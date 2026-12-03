"""Gerador determinístico de dados de DEMONSTRAÇÃO.

Lutadores e eventos daqui são fictícios. O manifest sai com ``is_fixture=True`` e o
build de produção do frontend se recusa a empacotá-los. Servem só para desenvolver
e revisar a interface sem depender da coleta.
"""

from __future__ import annotations

import hashlib
import random
from datetime import UTC, date, datetime, timedelta

from .metrics import derive
from .models import Bout, BoutResult, Event, FighterProfile, Provenance
from .publish import Snapshot

ROSTER = [
    # nome, apelido, categoria, altura, envergadura, base, nascimento, perfil
    ("Rafael Tavares", "Ferrão", "Lightweight", 178, 185, "Orthodox", "1994-03-11", "striker"),
    ("Dmitri Volkov", None, "Lightweight", 175, 180, "Orthodox", "1992-08-02", "wrestler"),
    ("Kaito Mori", "The Quiet Storm", "Featherweight", 170, 178, "Southpaw", "1997-01-23",
     "striker"),
    ("Isaac Mensah", None, "Featherweight", 173, 183, "Orthodox", "1995-06-30", "balanced"),
    ("Bruno Almeida", "Trator", "Middleweight", 185, 193, "Orthodox", "1991-11-15", "grappler"),
    ("Jonah Reyes", None, "Middleweight", 188, 196, "Switch", "1996-04-09", "striker"),
    ("Luka Petrovic", "Wolf", "Welterweight", 183, 190, "Southpaw", "1993-09-19", "balanced"),
    ("Samir Haddad", None, "Welterweight", 180, 188, "Orthodox", "1998-02-27", "wrestler"),
]

OPPONENTS = ["Marco Silveira", "Tomás Ferreyra", "Owen Blake", "Hiro Tanaka", "Nikolai Orlov",
             "Diego Lucero", "Chris Holloway", "Aaron Pike", "Felipe Moraes", "Yusuf Kaya"]


def fid(name: str) -> str:
    return hashlib.sha256(f"fixture:{name}".encode()).hexdigest()[:16]


PROFILES = {
    "striker": dict(slpm=(4.6, 6.2), acc=(0.48, 0.58), sapm=(2.8, 4.2), sdef=(0.55, 0.64),
                    td=(0.2, 0.9), tdacc=(0.2, 0.4), tddef=(0.62, 0.82), sub=(0.0, 0.3)),
    "wrestler": dict(slpm=(2.8, 3.9), acc=(0.40, 0.50), sapm=(2.2, 3.1), sdef=(0.52, 0.60),
                     td=(3.2, 5.0), tdacc=(0.40, 0.55), tddef=(0.70, 0.88), sub=(0.2, 0.7)),
    "grappler": dict(slpm=(2.5, 3.5), acc=(0.42, 0.52), sapm=(2.4, 3.4), sdef=(0.50, 0.58),
                     td=(2.0, 3.4), tdacc=(0.35, 0.48), tddef=(0.55, 0.70), sub=(1.0, 2.0)),
    "balanced": dict(slpm=(3.8, 4.8), acc=(0.45, 0.53), sapm=(2.9, 3.7), sdef=(0.55, 0.62),
                     td=(1.2, 2.2), tdacc=(0.32, 0.46), tddef=(0.65, 0.80), sub=(0.3, 0.8)),
}


def build() -> Snapshot:
    rng = random.Random(20261203)  # noqa: S311 — dados de demonstração, não criptografia
    now = datetime(2026, 12, 1, 12, 0, tzinfo=UTC)
    prov = Provenance(source_id="fixture", collected_at=now)
    fighters: list[FighterProfile] = []
    for name, nick, wc, h, r, stance, dob, kind in ROSTER:
        p = PROFILES[kind]

        def u(key: str, p: dict = p) -> float:
            return round(rng.uniform(*p[key]), 2)

        fights = []
        n = rng.randint(7, 14)
        d = date(2026, 10, 1)
        for i in range(n):
            d -= timedelta(days=rng.randint(110, 220))
            win = rng.random() < (0.72 if i < 4 else 0.62)
            method = rng.choice(
                {"striker": ["KO/TKO", "KO/TKO", "U-DEC", "S-DEC"],
                 "wrestler": ["U-DEC", "U-DEC", "SUB", "KO/TKO"],
                 "grappler": ["SUB", "SUB", "U-DEC", "KO/TKO"],
                 "balanced": ["U-DEC", "KO/TKO", "SUB", "S-DEC"]}[kind])
            finish = not method.endswith("DEC")
            rnd = rng.randint(1, 3) if finish else 3
            ss = rng.randint(18, 95)
            fights.append(dict(
                fight_id=fid(f"{name}-fight-{i}"), event_id=fid(f"event-{d.isoformat()}"),
                event_name=f"Demo Fight Night {200 - i * 3 - len(name) % 3}", date=d,
                opponent_id=None, opponent_name=rng.choice(OPPONENTS),
                outcome="win" if win else "loss", method=method,
                method_detail={"KO/TKO": "Punches", "SUB": "Rear Naked Choke"}.get(method),
                round=rnd, time=f"{rng.randint(0, 4)}:{rng.randint(0, 59):02d}" if finish
                else "5:00",
                knockdowns=rng.randint(0, 1) if win else 0,
                knockdowns_against=0 if win else rng.randint(0, 1),
                sig_strikes=ss, sig_strikes_against=max(0, ss + rng.randint(-35, 25)),
                takedowns=rng.randint(0, 6 if kind in ("wrestler", "grappler") else 2),
                takedowns_against=rng.randint(0, 2),
                sub_attempts=rng.randint(0, 3 if kind == "grappler" else 1),
                sub_attempts_against=rng.randint(0, 1),
            ))
        wins = sum(f["outcome"] == "win" for f in fights)
        raw = dict(
            id=fid(name), name=name, nickname=nick, weight_class=wc,
            record=dict(wins=wins + rng.randint(3, 8), losses=n - wins + rng.randint(0, 2),
                        draws=0, no_contests=0),
            height_cm=float(h), reach_cm=float(r), stance=stance,
            date_of_birth=date.fromisoformat(dob), weight_kg=None,
            career=dict(sig_strikes_landed_per_min=u("slpm"), sig_strike_accuracy=u("acc"),
                        sig_strikes_absorbed_per_min=u("sapm"), sig_strike_defense=u("sdef"),
                        takedowns_per_15=u("td"), takedown_accuracy=u("tdacc"),
                        takedown_defense=u("tddef"), submissions_per_15=u("sub")),
            fights=fights,
        )
        fighters.append(FighterProfile(**raw, derived=derive(raw), provenance=prov))

    by = {f.name: f for f in fighters}

    def bout(i: int, a: str, b: str, title: bool = False, result=None) -> Bout:
        return Bout(id=fid(f"bout-{a}-{b}"), order=i, weight_class=by[a].weight_class,
                    title_fight=title, a_id=by[a].id, a_name=a, b_id=by[b].id, b_name=b,
                    result=result)

    upcoming = Event(
        id=fid("event-upcoming"), name="Demo Fight Night: Tavares vs. Volkov",
        date=date(2026, 12, 12), location="São Paulo, Brasil", status="upcoming",
        bouts=[bout(0, "Rafael Tavares", "Dmitri Volkov"),
               bout(1, "Bruno Almeida", "Jonah Reyes"),
               bout(2, "Luka Petrovic", "Samir Haddad"),
               bout(3, "Kaito Mori", "Isaac Mensah")],
        provenance=prov,
    )
    past = Event(
        id=fid("event-past"), name="Demo Fight Night 199", date=date(2026, 10, 1),
        location="Las Vegas, EUA", status="completed",
        bouts=[bout(0, "Kaito Mori", "Samir Haddad",
                    result=BoutResult(winner_id=by["Kaito Mori"].id, outcome="win",
                                      method="KO/TKO", method_detail="Punches", round=2,
                                      time="3:41"))],
        provenance=prov,
    )
    return Snapshot(fighters=fighters, events=[upcoming, past], is_fixture=True)
