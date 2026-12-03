"""Banco de dados do CornerLab (SQLite).

É a base histórica oficial: fica versionada no branch `data` (db/cornerlab.sqlite) e é a origem
de todos os snapshots publicados. O schema espelha `supabase/migrations` (camada core), para que
a migração para PostgreSQL seja uma cópia direta quando necessária.

Cada carga:
1. monta um banco NOVO em arquivo temporário a partir da fonte validada;
2. compara com o banco anterior (guardas de volume e registro de alterações);
3. preserva o histórico de cargas e de alterações;
4. troca o arquivo de forma atômica.
"""

from __future__ import annotations

import json
import os
import sqlite3
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from .sources.mirror_csv import MirrorData

SCHEMA_VERSION = 1

SCHEMA = """
pragma foreign_keys = on;

create table meta (key text primary key, value text not null);

create table loads (
  id            integer primary key,
  loaded_at     text not null,
  source_id     text not null,
  revision      text not null,
  file_hashes   text not null,
  counts        text not null,
  quarantined   integer not null
);

create table events (
  id        text primary key check (length(id) = 16),
  name      text not null,
  date      text,
  location  text,
  status    text not null check (status in ('upcoming', 'completed'))
);

create table fighters (
  id          text primary key check (length(id) = 16),
  name        text not null,
  nickname    text,
  height_cm   real check (height_cm between 140 and 230),
  weight_kg   real check (weight_kg between 45 and 180),
  reach_cm    real check (reach_cm between 130 and 240),
  stance      text,
  dob         text
);

create table bouts (
  id             text primary key check (length(id) = 16),
  event_id       text not null references events(id),
  bout_order     integer not null check (bout_order >= 0),
  weight_class   text,
  title_fight    integer not null default 0,
  a_id           text not null references fighters(id),
  b_id           text not null references fighters(id),
  outcome        text not null check (outcome in ('win', 'draw', 'nc')),
  winner_id      text references fighters(id),
  method         text,
  method_detail  text,
  end_round      integer check (end_round between 1 and 5),
  end_time       text,
  time_format    text,
  referee        text,
  duration_s     integer check (duration_s >= 0),
  check (a_id <> b_id),
  check (winner_id is null or winner_id in (a_id, b_id))
);
create index bouts_a on bouts(a_id);
create index bouts_b on bouts(b_id);
create index bouts_event on bouts(event_id);

create table round_stats (
  bout_id     text not null references bouts(id),
  fighter_id  text not null references fighters(id),
  round       integer not null check (round between 1 and 5),
  kd integer, sig_l integer, sig_a integer, tot_l integer, tot_a integer,
  td_l integer, td_a integer, sub_att integer, rev integer, ctrl_s integer,
  head_l integer, head_a integer, body_l integer, body_a integer, leg_l integer, leg_a integer,
  dist_l integer, dist_a integer, clinch_l integer, clinch_a integer,
  ground_l integer, ground_a integer,
  primary key (bout_id, fighter_id, round),
  check (sig_l is null or sig_a is null or sig_l <= sig_a),
  check (td_l is null or td_a is null or td_l <= td_a)
);

create table quarantine (
  load_id  integer not null references loads(id),
  entity   text not null,
  key      text not null,
  reason   text not null
);

create table upcoming_events (
  id          text primary key check (length(id) = 16),
  payload     text not null,
  fetched_at  text not null,
  source      text not null
);

create table changes (
  load_id   integer not null,
  at        text not null,
  entity    text not null,
  row_id    text not null,
  field     text not null,
  old_value text,
  new_value text
);
"""

_INSERT_ROUND = "insert into round_stats values (" + ",".join("?" * 25) + ")"  # noqa: S608  # nosec B608
TRACKED_BOUT_FIELDS = ("outcome", "winner_id", "method", "end_round", "end_time", "a_id", "b_id")


class DatabaseBlockedError(RuntimeError):
    pass


@dataclass(frozen=True)
class LoadResult:
    load_id: int
    counts: dict[str, int]
    quarantined: int
    changes: int


def connect(path: Path, readonly: bool = False) -> sqlite3.Connection:
    uri = f"file:{path}?mode=ro" if readonly else f"file:{path}"
    con = sqlite3.connect(uri, uri=True)
    con.row_factory = sqlite3.Row
    con.execute("pragma foreign_keys = on")
    return con


def _counts(con: sqlite3.Connection) -> dict[str, int]:
    return {t: con.execute(f"select count(*) from {t}").fetchone()[0]  # noqa: S608  # nosec B608
            for t in ("events", "fighters", "bouts", "round_stats")}


def _pair(v: tuple[int, int] | None, i: int) -> int | None:
    return None if v is None else v[i]


def build(data: MirrorData, db_path: Path, max_drop_ratio: float = 0.01) -> LoadResult:
    db_path = db_path.resolve()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = db_path.with_suffix(".tmp")
    if tmp.exists():
        tmp.unlink()
    con = connect(tmp)
    try:
        con.executescript(SCHEMA)
        now = datetime.now(UTC).isoformat(timespec="seconds")
        con.execute("insert into meta values ('schema_version', ?)", (str(SCHEMA_VERSION),))

        used_fighters = {fid for b in data.bouts.values() for fid in (b.a_id, b.b_id)}
        used_events = {b.event_id for b in data.bouts.values()}
        con.executemany(
            "insert into events values (?,?,?,?,?)",
            [(e.id, e.name, e.date.isoformat() if e.date else None, e.location, "completed")
             for e in data.events.values() if e.id in used_events],
        )
        con.executemany(
            "insert into fighters values (?,?,?,?,?,?,?,?)",
            [(f.id, f.name, f.nickname, f.height_cm, f.weight_kg, f.reach_cm, f.stance,
              f.date_of_birth.isoformat() if f.date_of_birth else None)
             for f in data.fighters.values() if f.id in used_fighters],
        )
        con.executemany(
            "insert into bouts values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            [(b.id, b.event_id, b.order, b.weight_class, int(b.title_fight), b.a_id, b.b_id,
              b.outcome, b.winner_id, b.method, b.method_detail, b.end_round, b.end_time,
              b.time_format, b.referee, b.duration_s) for b in data.bouts.values()],
        )
        rows = []
        for b in data.bouts.values():
            for fid, lines in b.rounds.items():
                seen: set[int] = set()
                for r in lines:
                    if r.round in seen or not 1 <= r.round <= 5:
                        continue
                    seen.add(r.round)
                    rows.append((
                        b.id, fid, r.round, r.kd, _pair(r.sig, 0), _pair(r.sig, 1),
                        _pair(r.total, 0), _pair(r.total, 1), _pair(r.td, 0), _pair(r.td, 1),
                        r.sub, r.rev, r.ctrl_s, _pair(r.head, 0), _pair(r.head, 1),
                        _pair(r.body, 0), _pair(r.body, 1), _pair(r.leg, 0), _pair(r.leg, 1),
                        _pair(r.distance, 0), _pair(r.distance, 1), _pair(r.clinch, 0),
                        _pair(r.clinch, 1), _pair(r.ground, 0), _pair(r.ground, 1),
                    ))
        con.executemany(_INSERT_ROUND, rows)

        counts = _counts(con)

        # Histórico preservado e comparação com o banco anterior
        changes: list[tuple] = []
        if db_path.exists():
            prev = connect(db_path, readonly=True)
            try:
                prev_counts = _counts(prev)
                for table in ("events", "bouts"):
                    old, new = prev_counts[table], counts[table]
                    if old and (old - new) / old > max_drop_ratio:
                        raise DatabaseBlockedError(
                            f"queda suspeita em {table}: {old} → {new}. Revisão humana necessária."
                        )
                for row in prev.execute("select * from loads order by id"):
                    con.execute("insert into loads values (?,?,?,?,?,?,?)", tuple(row))
                for row in prev.execute("select * from changes"):
                    con.execute("insert into changes values (?,?,?,?,?,?,?)", tuple(row))
                has_upcoming = prev.execute(
                    "select 1 from sqlite_master where name = 'upcoming_events'").fetchone()
                if has_upcoming:
                    for row in prev.execute("select * from upcoming_events"):
                        con.execute("insert into upcoming_events values (?,?,?,?)", tuple(row))
                cols = ", ".join(TRACKED_BOUT_FIELDS)
                old_bouts = {r["id"]: r for r in prev.execute(f"select id, {cols} from bouts")}  # noqa: S608  # nosec B608
                for r in con.execute(f"select id, {cols} from bouts"):  # noqa: S608  # nosec B608
                    o = old_bouts.get(r["id"])
                    if not o:
                        continue
                    for fld in TRACKED_BOUT_FIELDS:
                        if o[fld] != r[fld]:
                            changes.append(("bout", r["id"], fld, o[fld], r[fld]))
            finally:
                prev.close()

        cur = con.execute(
            "insert into loads (loaded_at, source_id, revision, file_hashes, counts, quarantined)"
            " values (?,?,?,?,?,?)",
            (now, "ufcstats_mirror", data.revision, json.dumps(data.file_hashes, sort_keys=True),
             json.dumps(counts, sort_keys=True), len(data.quarantine.items)),
        )
        load_id = int(cur.lastrowid or 0)
        con.executemany("insert into quarantine values (?,?,?,?)",
                        [(load_id, *q) for q in data.quarantine.items])
        con.executemany("insert into changes values (?,?,?,?,?,?,?)",
                        [(load_id, now, *c) for c in changes])
        con.commit()
        problems = con.execute("pragma foreign_key_check").fetchall()
        if problems:
            raise DatabaseBlockedError(f"{len(problems)} referências quebradas no banco novo")
        con.execute("vacuum")
    except Exception:
        con.close()
        tmp.unlink(missing_ok=True)
        raise
    con.close()
    os.replace(tmp, db_path)
    return LoadResult(load_id=load_id, counts=counts, quarantined=len(data.quarantine.items),
                      changes=len(changes))


def fighters_by_name(db_path: Path) -> dict[str, list[str]]:
    from .upcoming import norm

    con = connect(db_path, readonly=True)
    try:
        out: dict[str, list[str]] = {}
        for r in con.execute("select id, name from fighters"):
            out.setdefault(norm(r["name"]), []).append(r["id"])
        return out
    finally:
        con.close()


def store_upcoming(db_path: Path, events: list, source: str) -> int:
    """Substitui os cards futuros salvos (só quando a busca da fonte deu certo)."""
    now = datetime.now(UTC).isoformat(timespec="seconds")
    con = connect(db_path)
    try:
        with con:
            con.execute("delete from upcoming_events")
            con.executemany(
                "insert into upcoming_events values (?,?,?,?)",
                [(e.id, json.dumps(e.to_json(), ensure_ascii=False, sort_keys=True), now, source)
                 for e in events],
            )
        return len(events)
    finally:
        con.close()
