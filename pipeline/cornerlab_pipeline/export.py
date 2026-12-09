"""Exporta o banco (SQLite) para o snapshot público (contrato em models.py).

Médias de carreira são RECALCULADAS a partir das estatísticas por round, com as mesmas
definições do UFCStats (ver docs/methodology.md). Lutas sem duração conhecida ou sem
estatísticas ficam fora das médias por minuto, mas continuam no histórico.
"""

from __future__ import annotations

import json
import sqlite3
from collections import defaultdict
from datetime import UTC, date, datetime
from pathlib import Path

from .db import connect
from .metrics import derive
from .models import (
    Bout,
    BoutResult,
    CareerStats,
    Event,
    FighterProfile,
    Provenance,
    SourceRef,
)
from .publish import MIRROR_SOURCE, Snapshot
from .upcoming import UpEvent

UFCSTATS_FIGHTER = "https://www.ufcstats.com/fighter-details/{}"
UFCSTATS_EVENT = "https://www.ufcstats.com/event-details/{}"

_RECORD_KEY = {"win": "wins", "loss": "losses", "draw": "draws", "nc": "no_contests"}
_SUM_COLS = ("kd", "sig_l", "sig_a", "td_l", "td_a", "sub_att")


def _ratio(num: float, den: float, digits: int = 4) -> float | None:
    return None if den <= 0 else round(num / den, digits)


def career_from_totals(rows: list[dict]) -> dict[str, float | None]:
    """rows: uma entrada por luta com totais do lutador ('me_*'), do adversário ('op_*')
    e a duração em segundos. Só lutas com estatística e duração entram."""
    usable = [r for r in rows if r["duration_s"] and r["me_sig_a"] is not None]
    minutes = sum(r["duration_s"] for r in usable) / 60
    if minutes <= 0:
        return {k: None for k in CareerStats.model_fields}
    s = lambda k: sum(r[k] or 0 for r in usable)  # noqa: E731
    def per_min(v: float) -> float:
        return round(v / minutes, 2)
    def per15(v: float) -> float:
        return round(v / minutes * 15, 2)
    op_sig_a, op_td_a = s("op_sig_a"), s("op_td_a")
    return {
        "sig_strikes_landed_per_min": per_min(s("me_sig_l")),
        "sig_strike_accuracy": _ratio(s("me_sig_l"), s("me_sig_a"), 2),
        "sig_strikes_absorbed_per_min": per_min(s("op_sig_l")),
        "sig_strike_defense": (None if op_sig_a <= 0
                               else round(1 - s("op_sig_l") / op_sig_a, 2)),
        "takedowns_per_15": per15(s("me_td_l")),
        "takedown_accuracy": _ratio(s("me_td_l"), s("me_td_a"), 2),
        "takedown_defense": (None if op_td_a <= 0 else round(1 - s("op_td_l") / op_td_a, 2)),
        "submissions_per_15": per15(s("me_sub_att")),
    }


def _totals(con: sqlite3.Connection) -> dict[tuple[str, str], dict[str, int | None]]:
    cols = ", ".join(f"sum({c}) as {c}" for c in _SUM_COLS)
    out: dict[tuple[str, str], dict[str, int | None]] = {}
    q = f"select bout_id, fighter_id, {cols} from round_stats group by bout_id, fighter_id"  # noqa: S608  # nosec B608
    for r in con.execute(q):
        out[(r["bout_id"], r["fighter_id"])] = {c: r[c] for c in _SUM_COLS}
    return out


def _round_details(con: sqlite3.Connection) -> dict[tuple[str, str], list[dict]]:
    """Round rows are optional and only published with BOTH sides present.

    Never expose one-sided or incomplete round pairs as if the other fighter
    recorded zero. The raw SQLite table remains the source of truth.
    """
    by_round: dict[tuple[str, int], dict[str, sqlite3.Row]] = defaultdict(dict)
    duplicated: set[tuple[str, int]] = set()
    for row in con.execute("select * from round_stats order by bout_id, round, fighter_id"):
        key = (row["bout_id"], row["round"])
        fighter_id = row["fighter_id"]
        if fighter_id in by_round[key]:
            # Two rows for the same corner/round are ambiguous even if their
            # numbers happen to match. Never silently overwrite a source row.
            duplicated.add(key)
        else:
            by_round[key][fighter_id] = row
    out: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for (bout_id, number), sides in by_round.items():
        if (bout_id, number) in duplicated or len(sides) != 2:
            continue
        for fighter_id, me in sides.items():
            opponent = next((v for fid, v in sides.items() if fid != fighter_id), None)
            if opponent is None:
                continue
            # Exclude malformed or partial rows; null fields remain explicitly
            # null when not available for either side.
            if any(me[col] is None or opponent[col] is None for col in ("sig_l", "sig_a")):
                continue
            if any(row["sig_l"] > row["sig_a"] for row in (me, opponent)):
                continue
            out[(bout_id, fighter_id)].append({
                "round": number,
                "sig_strikes": me["sig_l"],
                "sig_strikes_against": opponent["sig_l"],
                "sig_attempted": me["sig_a"],
                "sig_attempted_against": opponent["sig_a"],
                "takedowns": me["td_l"],
                "takedowns_against": opponent["td_l"],
                "takedowns_attempted": me["td_a"],
                "takedowns_attempted_against": opponent["td_a"],
                "knockdowns": me["kd"],
                "knockdowns_against": opponent["kd"],
                "submissions": me["sub_att"],
                "submissions_against": opponent["sub_att"],
                "control_seconds": me["ctrl_s"],
                "control_seconds_against": opponent["ctrl_s"],
            })
    return out


def _main_weight_class(rows: list[sqlite3.Row]) -> str | None:
    for r in rows:  # mais recente primeiro
        if r["weight_class"] and r["weight_class"] not in ("Catch Weight", "Open Weight"):
            return r["weight_class"]
    return rows[0]["weight_class"] if rows else None


def _load_upcoming(con: sqlite3.Connection, today: date,
                   completed: dict[str, sqlite3.Row],
                   bouts_by_event: dict[str, list[sqlite3.Row]]) -> list[tuple[UpEvent, datetime]]:
    has = con.execute("select 1 from sqlite_master where name = 'upcoming_events'").fetchone()
    if not has:
        return []
    out = []
    for r in con.execute("select payload, fetched_at from upcoming_events"):
        ev = UpEvent.from_json(json.loads(r["payload"]))
        if ev.date is not None and ev.date < today:
            continue
        # Se o evento já entrou na base oficial (mesma data e lutadores em comum), não duplica.
        ids = {i for b in ev.bouts for i in (b.a_id, b.b_id) if i}
        dup = any(
            e["date"] == (ev.date.isoformat() if ev.date else None)
            and ids & {x for b in bouts_by_event[eid] for x in (b["a_id"], b["b_id"])}
            for eid, e in completed.items()
        )
        if not dup:
            out.append((ev, datetime.fromisoformat(r["fetched_at"])))
    return out


def export(db_path: Path, today: date | None = None) -> Snapshot:
    today = today or datetime.now(UTC).date()
    con = connect(db_path, readonly=True)
    try:
        last_load = con.execute("select * from loads order by id desc limit 1").fetchone()
        revision = last_load["revision"] if last_load else None
        collected = (datetime.fromisoformat(last_load["loaded_at"]) if last_load
                     else datetime.now(UTC))
        quarantined = [f"{r['entity']}:{r['key']}:{r['reason']}"[:200] for r in con.execute(
            "select entity, key, reason from quarantine where load_id = ?",
            (last_load["id"] if last_load else -1,))]

        events = {r["id"]: r for r in con.execute("select * from events")}
        fighters = {r["id"]: r for r in con.execute("select * from fighters")}
        totals = _totals(con)
        round_details = _round_details(con)
        bouts = list(con.execute(
            "select b.*, e.date as event_date, e.name as event_name from bouts b "
            "join events e on e.id = b.event_id order by e.date desc, b.bout_order"))

        by_fighter: dict[str, list[sqlite3.Row]] = defaultdict(list)
        by_event: dict[str, list[sqlite3.Row]] = defaultdict(list)
        for b in bouts:
            by_fighter[b["a_id"]].append(b)
            by_fighter[b["b_id"]].append(b)
            by_event[b["event_id"]].append(b)
        upcoming = _load_upcoming(con, today, events, by_event)
        next_fights: dict[str, list[dict]] = defaultdict(list)
        for ev, _ in upcoming:
            for b in ev.bouts:
                sides = ((b.a_id, b.b_id, b.b_name), (b.b_id, b.a_id, b.a_name))
                for me, opp_id, opp_name in sides:
                    if me:
                        next_fights[me].append({
                            "fight_id": b.id, "event_id": ev.id, "event_name": ev.name,
                            "date": ev.date, "opponent_id": opp_id, "opponent_name": opp_name,
                            "outcome": "upcoming", "method": None, "method_detail": None,
                            "round": None, "time": None, "knockdowns": None,
                            "knockdowns_against": None, "sig_strikes": None,
                            "sig_strikes_against": None, "takedowns": None,
                            "takedowns_against": None, "sub_attempts": None,
                            "sub_attempts_against": None,
                        })

        profiles: list[FighterProfile] = []
        for fid, rows in by_fighter.items():
            f = fighters[fid]
            fights, career_rows = [], []
            rec = {"wins": 0, "losses": 0, "draws": 0, "no_contests": 0}
            for b in rows:
                opp = b["b_id"] if b["a_id"] == fid else b["a_id"]
                if b["outcome"] == "win":
                    outcome = "win" if b["winner_id"] == fid else "loss"
                else:
                    outcome = b["outcome"]
                rec[_RECORD_KEY[outcome]] += 1
                me = totals.get((b["id"], fid))
                op = totals.get((b["id"], opp))
                has = me is not None and op is not None
                fights.append({
                    "fight_id": b["id"], "event_id": b["event_id"], "event_name": b["event_name"],
                    "date": date.fromisoformat(b["event_date"]) if b["event_date"] else None,
                    "opponent_id": opp, "opponent_name": fighters[opp]["name"],
                    "outcome": outcome, "method": b["method"], "method_detail": b["method_detail"],
                    "round": b["end_round"], "time": b["end_time"],
                    "knockdowns": me["kd"] if has else None,
                    "knockdowns_against": op["kd"] if has else None,
                    "sig_strikes": me["sig_l"] if has else None,
                    "sig_strikes_against": op["sig_l"] if has else None,
                    "takedowns": me["td_l"] if has else None,
                    "takedowns_against": op["td_l"] if has else None,
                    "sub_attempts": me["sub_att"] if has else None,
                    "sub_attempts_against": op["sub_att"] if has else None,
                    "rounds": (
                        lines if (
                            (lines := round_details.get((b["id"], fid), []))
                            and b["end_round"] is not None
                            and [item["round"] for item in lines]
                            == list(range(1, b["end_round"] + 1))
                        ) else []
                    ),
                })
                if has:
                    career_rows.append({
                        "duration_s": b["duration_s"],
                        **{f"me_{k}": v for k, v in me.items()},
                        **{f"op_{k}": v for k, v in op.items()},
                    })
            career = career_from_totals(career_rows)
            raw = {"fights": fights, "career": career}
            last_fight = fights[0]["date"] if fights else None
            fights = next_fights.get(fid, []) + fights
            profiles.append(FighterProfile(
                id=fid, name=f["name"], nickname=f["nickname"], record=rec, record_scope="ufc",
                last_fight_date=last_fight,
                weight_class=_main_weight_class(rows), height_cm=f["height_cm"],
                reach_cm=f["reach_cm"], stance=f["stance"],
                date_of_birth=date.fromisoformat(f["dob"]) if f["dob"] else None,
                weight_kg=f["weight_kg"], career=career, fights=fights, derived=derive(raw),
                provenance=Provenance(source_id="ufcstats_mirror",
                                      source_url=UFCSTATS_FIGHTER.format(fid),
                                      collected_at=collected),
            ))

        out_events: list[Event] = []
        for eid, e in events.items():
            out_events.append(Event(
                id=eid, name=e["name"],
                date=date.fromisoformat(e["date"]) if e["date"] else None,
                location=e["location"], status=e["status"],
                bouts=[Bout(
                    id=b["id"], order=b["bout_order"], weight_class=b["weight_class"],
                    title_fight=bool(b["title_fight"]), a_id=b["a_id"],
                    a_name=fighters[b["a_id"]]["name"], b_id=b["b_id"],
                    b_name=fighters[b["b_id"]]["name"],
                    result=BoutResult(winner_id=b["winner_id"], outcome=b["outcome"],
                                      method=b["method"], method_detail=b["method_detail"],
                                      round=b["end_round"], time=b["end_time"]),
                ) for b in sorted(by_event[eid], key=lambda r: r["bout_order"])],
                provenance=Provenance(source_id="ufcstats_mirror",
                                      source_url=UFCSTATS_EVENT.format(eid),
                                      collected_at=collected),
            ))
        for ev, fetched in upcoming:
            out_events.append(Event(
                id=ev.id, name=ev.name, date=ev.date, location=ev.location, status="upcoming",
                bouts=[Bout(
                    id=b.id, order=b.order, weight_class=b.weight_class, a_id=b.a_id,
                    a_name=b.a_name, b_id=b.b_id, b_name=b.b_name, segment=b.segment,
                    note=b.note, sources=[SourceRef(label=s.label, url=s.url) for s in b.sources],
                ) for b in ev.bouts],
                provenance=Provenance(source_id="wikipedia", source_url=ev.source_url,
                                      collected_at=fetched),
            ))
    finally:
        con.close()
    return Snapshot(fighters=profiles, events=out_events, quarantined=quarantined,
                    source=MIRROR_SOURCE, revision=revision)
