"""Leitura do espelho público em CSV do UFCStats (github.com/Greco1899/scrape_ufc_stats).

O espelho é tratado como dado NÃO confiável:
- só os seis CSVs conhecidos são lidos, com o módulo csv (nenhum código do repositório é executado);
- cada célula é validada; linha inválida vai para a quarentena com o motivo;
- identificadores vêm das URLs do UFCStats e passam por regex antes de qualquer uso;
- lutas cujo nome de lutador é ambíguo (dois atletas com o mesmo nome) não são atribuídas
  a ninguém por palpite: ficam em quarentena até uma correção manual em
  ``data/overrides/fighter_links.csv``.
"""

from __future__ import annotations

import csv
import hashlib
import re
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

from . import ufcstats as uf

FILES = {
    "events": "ufc_event_details.csv",
    "results": "ufc_fight_results.csv",
    "stats": "ufc_fight_stats.csv",
    "fighters": "ufc_fighter_details.csv",
    "tott": "ufc_fighter_tott.csv",
}
MAX_FILE_BYTES = 64 * 1024 * 1024
MAX_ROWS = 500_000

_ID = re.compile(r"/(event|fighter|fight)-details/([0-9a-f]{16})\b")
_OF = re.compile(r"^(\d+) of (\d+)$")
_CLOCK = re.compile(r"^(\d{1,3}):(\d{2})$")


class MirrorError(RuntimeError):
    """Arquivo ausente, grande demais ou com cabeçalho inesperado: a carga inteira para."""


@dataclass
class Quarantine:
    items: list[tuple[str, str, str]] = field(default_factory=list)  # (entidade, id/chave, motivo)

    def add(self, entity: str, key: str, reason: str) -> None:
        self.items.append((entity, key[:200], reason[:300]))


@dataclass
class RoundLine:
    round: int
    kd: int | None
    sig: tuple[int, int] | None
    total: tuple[int, int] | None
    td: tuple[int, int] | None
    sub: int | None
    rev: int | None
    ctrl_s: int | None
    head: tuple[int, int] | None
    body: tuple[int, int] | None
    leg: tuple[int, int] | None
    distance: tuple[int, int] | None
    clinch: tuple[int, int] | None
    ground: tuple[int, int] | None


@dataclass
class MirrorBout:
    id: str
    event_id: str
    order: int
    a_id: str
    a_name: str
    b_id: str
    b_name: str
    weight_class: str | None
    title_fight: bool
    outcome: str  # win (A venceu) | draw | nc
    winner_id: str | None
    method: str | None
    method_detail: str | None
    end_round: int | None
    end_time: str | None
    time_format: str | None
    referee: str | None
    duration_s: int | None
    rounds: dict[str, list[RoundLine]] = field(default_factory=dict)  # fighter_id -> rounds


@dataclass
class MirrorFighter:
    id: str
    name: str
    nickname: str | None
    height_cm: float | None
    weight_kg: float | None
    reach_cm: float | None
    stance: str | None
    date_of_birth: date | None


@dataclass
class MirrorEvent:
    id: str
    name: str
    date: date | None
    location: str | None


@dataclass
class MirrorData:
    revision: str
    file_hashes: dict[str, str]
    events: dict[str, MirrorEvent]
    fighters: dict[str, MirrorFighter]
    bouts: dict[str, MirrorBout]
    quarantine: Quarantine


# ------------------------------------------------------------------ helpers

def _id(kind: str, url: str | None) -> str | None:
    m = _ID.search(url or "")
    return m.group(2) if m and m.group(1) == kind else None


def _clean(v: str | None) -> str | None:
    if v is None:
        return None
    v = " ".join(v.split())
    return None if v in ("", "--", "---") else v


def _int(v: str | None) -> int | None:
    v = _clean(v)
    if v is None:
        return None
    if re.fullmatch(r"\d+(\.0)?", v):
        return int(float(v))
    raise ValueError(f"inteiro inválido {v!r}")


def _of(v: str | None) -> tuple[int, int] | None:
    v = _clean(v)
    if v is None:
        return None
    m = _OF.match(v)
    if not m:
        raise ValueError(f"valor 'x of y' inválido {v!r}")
    landed, att = int(m.group(1)), int(m.group(2))
    if landed > att:
        raise ValueError(f"acertos maiores que tentativas {v!r}")
    return landed, att


def _clock(v: str | None) -> int | None:
    v = _clean(v)
    if v is None:
        return None
    m = _CLOCK.match(v)
    if not m or int(m.group(2)) > 59:
        raise ValueError(f"tempo inválido {v!r}")
    return int(m.group(1)) * 60 + int(m.group(2))


def round_lengths(time_format: str | None) -> list[int] | None:
    """'3 Rnd (5-5-5)' -> [300, 300, 300]; 'No Time Limit' -> None."""
    m = re.search(r"\(([\d-]+)\)", time_format or "")
    if not m:
        return None
    return [int(x) * 60 for x in m.group(1).split("-") if x]


def fight_duration(time_format: str | None, end_round: int | None, end_time: str | None) -> int | None:
    lengths = round_lengths(time_format)
    t = _clock(end_time)
    if not lengths or end_round is None or t is None or end_round > len(lengths):
        return None
    return sum(lengths[: end_round - 1]) + t


def _weight_class(raw: str | None) -> tuple[str | None, bool]:
    raw = _clean(raw) or ""
    title = "Title" in raw or "Championship" in raw
    for wc in uf.WEIGHT_CLASSES:
        if wc in raw:
            return wc, title
    return None, title


def _method(raw: str | None) -> str | None:
    m = _clean(raw)
    if m is None:
        return None
    table = {
        "Decision - Unanimous": "U-DEC", "Decision - Split": "S-DEC",
        "Decision - Majority": "M-DEC", "KO/TKO": "KO/TKO",
        "TKO - Doctor's Stoppage": "KO/TKO", "Submission": "SUB", "DQ": "DQ",
        "Overturned": "Overturned", "Could Not Continue": "CNC", "Other": "Other",
    }
    return table.get(m, m)


def _rows(path: Path, expected: set[str]) -> list[dict[str, str]]:
    if not path.is_file():
        raise MirrorError(f"arquivo ausente: {path.name}")
    if path.stat().st_size > MAX_FILE_BYTES:
        raise MirrorError(f"arquivo grande demais: {path.name}")
    with path.open(encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh)
        header = set(reader.fieldnames or [])
        if not expected <= header:
            raise MirrorError(f"cabeçalho inesperado em {path.name}: faltam {expected - header}")
        rows = []
        for i, row in enumerate(reader):
            if i >= MAX_ROWS:
                raise MirrorError(f"linhas demais em {path.name}")
            rows.append(row)
    return rows


def _sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_overrides(path: Path | None) -> dict[tuple[str, str], str]:
    """Correções manuais revisadas: (fight_id, nome) -> fighter_id."""
    if not path or not path.is_file():
        return {}
    out: dict[tuple[str, str], str] = {}
    for row in _rows(path, {"fight_id", "fighter_name", "fighter_id"}):
        fid, name, fighter = row["fight_id"].strip(), row["fighter_name"].strip(), row["fighter_id"].strip()
        if re.fullmatch(r"[0-9a-f]{16}", fid) and re.fullmatch(r"[0-9a-f]{16}", fighter):
            out[(fid, name)] = fighter
    return out


# ------------------------------------------------------------------ carga

def load(mirror_dir: Path, revision: str, overrides_path: Path | None = None) -> MirrorData:
    q = Quarantine()
    hashes = {k: _sha(mirror_dir / f) for k, f in FILES.items() if (mirror_dir / f).is_file()}
    overrides = load_overrides(overrides_path)

    # Eventos
    events: dict[str, MirrorEvent] = {}
    by_event_name: dict[str, str] = {}
    for row in _rows(mirror_dir / FILES["events"], {"EVENT", "URL", "DATE", "LOCATION"}):
        eid, name = _id("event", row["URL"]), _clean(row["EVENT"])
        if not eid or not name:
            q.add("event", row.get("URL", "")[:80], "evento sem id ou nome")
            continue
        try:
            d = uf.parse_date(row["DATE"])
        except uf.ParseError as exc:
            q.add("event", eid, str(exc))
            continue
        events[eid] = MirrorEvent(eid, name, d, _clean(row["LOCATION"]))
        by_event_name[name] = eid

    # Lutadores
    fighters: dict[str, MirrorFighter] = {}
    for row in _rows(mirror_dir / FILES["fighters"], {"FIRST", "LAST", "NICKNAME", "URL"}):
        fid = _id("fighter", row["URL"])
        name = _clean(f"{row['FIRST']} {row['LAST']}")
        if not fid or not name:
            q.add("fighter", row.get("URL", "")[:80], "lutador sem id ou nome")
            continue
        fighters[fid] = MirrorFighter(fid, name, _clean(row["NICKNAME"]), None, None, None, None, None)
    for row in _rows(mirror_dir / FILES["tott"], {"FIGHTER", "HEIGHT", "WEIGHT", "REACH", "STANCE", "DOB", "URL"}):
        fid = _id("fighter", row["URL"])
        f = fighters.get(fid or "")
        if not f:
            continue
        try:
            f.height_cm = uf.parse_height_cm(row["HEIGHT"])
            f.weight_kg = uf.parse_weight_kg(row["WEIGHT"])
            f.reach_cm = uf.parse_reach_cm(row["REACH"])
            f.date_of_birth = uf.parse_date(row["DOB"])
        except uf.ParseError as exc:
            q.add("fighter", f.id, f"medidas inválidas: {exc}")
        f.stance = _clean(row["STANCE"])
        # Medidas fora da faixa plausível não são publicadas
        if f.height_cm is not None and not 140 <= f.height_cm <= 230:
            f.height_cm = None
        if f.reach_cm is not None and not 130 <= f.reach_cm <= 240:
            f.reach_cm = None
        if f.weight_kg is not None and not 45 <= f.weight_kg <= 180:
            f.weight_kg = None

    names: dict[str, list[str]] = defaultdict(list)
    for f in fighters.values():
        names[f.name].append(f.id)

    def resolve(fight_id: str, name: str) -> tuple[str | None, str | None]:
        if (fight_id, name) in overrides:
            return overrides[(fight_id, name)], None
        ids = names.get(name, [])
        if len(ids) == 1:
            return ids[0], None
        return None, "nome-ambiguo" if ids else "lutador-desconhecido"

    # Resultados
    bouts: dict[str, MirrorBout] = {}
    order_in_event: Counter[str] = Counter()
    key_to_bout: dict[tuple[str, str], str] = {}
    for row in _rows(mirror_dir / FILES["results"], {"EVENT", "BOUT", "OUTCOME", "WEIGHTCLASS",
                                                     "METHOD", "ROUND", "TIME", "TIME FORMAT",
                                                     "REFEREE", "DETAILS", "URL"}):
        bid = _id("fight", row["URL"])
        ev_name = _clean(row["EVENT"]) or ""
        eid = by_event_name.get(ev_name)
        bout_name = _clean(row["BOUT"]) or ""
        if not bid or not eid:
            q.add("bout", bid or bout_name, "luta sem id ou evento conhecido")
            continue
        parts = [p.strip() for p in bout_name.split(" vs. ")]
        if len(parts) != 2:
            q.add("bout", bid, "nome da luta fora do padrão 'A vs. B'")
            continue
        (a_id, a_err), (b_id, b_err) = resolve(bid, parts[0]), resolve(bid, parts[1])
        if a_err or b_err or a_id == b_id:
            q.add("bout", bid, f"{a_err or b_err or 'mesmo-lutador'}: {bout_name}")
            continue
        outcome_raw = (_clean(row["OUTCOME"]) or "").upper()
        if outcome_raw == "W/L":
            outcome, winner = "win", a_id
        elif outcome_raw == "L/W":
            outcome, winner = "win", b_id
        elif outcome_raw == "D/D":
            outcome, winner = "draw", None
        elif outcome_raw == "NC/NC":
            outcome, winner = "nc", None
        else:
            q.add("bout", bid, f"resultado desconhecido {outcome_raw!r}")
            continue
        try:
            end_round = _int(row["ROUND"])
            end_time = _clean(row["TIME"])
            if end_round is not None and not 1 <= end_round <= 5:
                raise ValueError(f"round fora da faixa {end_round}")
            duration = fight_duration(row["TIME FORMAT"], end_round, end_time)
        except ValueError as exc:
            q.add("bout", bid, str(exc))
            continue
        wc, title = _weight_class(row["WEIGHTCLASS"])
        method = _method(row["METHOD"])
        detail = _clean(row["DETAILS"])
        if method in ("U-DEC", "S-DEC", "M-DEC"):
            detail = None  # placares dos juízes ficam fora do perfil público nesta fase
        bouts[bid] = MirrorBout(
            id=bid, event_id=eid, order=order_in_event[eid], a_id=a_id, a_name=parts[0],
            b_id=b_id, b_name=parts[1], weight_class=wc, title_fight=title, outcome=outcome,
            winner_id=winner, method=method, method_detail=detail, end_round=end_round,
            end_time=end_time if end_time and _CLOCK.match(end_time) else None,
            time_format=_clean(row["TIME FORMAT"]), referee=_clean(row["REFEREE"]),
            duration_s=duration,
        )
        order_in_event[eid] += 1
        key_to_bout[(ev_name, bout_name)] = bid

    # Estatísticas por round
    invalid: set[str] = set()
    for row in _rows(mirror_dir / FILES["stats"], {"EVENT", "BOUT", "ROUND", "FIGHTER", "KD",
                                                   "SIG.STR.", "TOTAL STR.", "TD", "SUB.ATT",
                                                   "REV.", "CTRL", "HEAD", "BODY", "LEG",
                                                   "DISTANCE", "CLINCH", "GROUND"}):
        bid = key_to_bout.get((_clean(row["EVENT"]) or "", _clean(row["BOUT"]) or ""))
        if not bid or not _clean(row["ROUND"]):
            continue
        b = bouts[bid]
        name = _clean(row["FIGHTER"]) or ""
        fid = b.a_id if name == b.a_name else b.b_id if name == b.b_name else None
        if fid is None:
            q.add("round", bid, f"lutador {name!r} não confere com a luta")
            invalid.add(bid)
            continue
        try:
            rnd = int((_clean(row["ROUND"]) or "").replace("Round", "").strip())
            line = RoundLine(
                round=rnd, kd=_int(row["KD"]), sig=_of(row["SIG.STR."]),
                total=_of(row["TOTAL STR."]), td=_of(row["TD"]), sub=_int(row["SUB.ATT"]),
                rev=_int(row["REV."]), ctrl_s=_clock(row["CTRL"]), head=_of(row["HEAD"]),
                body=_of(row["BODY"]), leg=_of(row["LEG"]), distance=_of(row["DISTANCE"]),
                clinch=_of(row["CLINCH"]), ground=_of(row["GROUND"]),
            )
        except ValueError as exc:
            q.add("round", bid, str(exc))
            invalid.add(bid)
            continue
        b.rounds.setdefault(fid, []).append(line)

    # Uma linha inválida descarta TODAS as estatísticas da luta: médias nunca usam luta parcial.
    # Lutas com estatística de só um dos lados também ficam sem estatística.
    for b in bouts.values():
        if b.id in invalid:
            b.rounds = {}
        elif b.rounds and (set(b.rounds) != {b.a_id, b.b_id}
                           or len(b.rounds[b.a_id]) != len(b.rounds[b.b_id])):
            q.add("round", b.id, "estatísticas incompletas (um lado só)")
            b.rounds = {}

    return MirrorData(revision=revision, file_hashes=hashes, events=events, fighters=fighters,
                      bouts=bouts, quarantine=q)
