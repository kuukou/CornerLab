"""Parsers estáticos para páginas do UFCStats (https://www.ufcstats.com).

Todo HTML é tratado como não confiável: nada é executado, só texto e atributos `href`
são lidos, e todo identificador extraído é validado por regex antes de ser usado.
Se a estrutura da página mudar, o parser falha de forma explícita (ParseError) e o
item vai para a quarentena em vez de publicar dado incompleto.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import date, datetime

from selectolax.parser import HTMLParser, Node

BASE = "https://www.ufcstats.com"
EVENTS_UPCOMING = f"{BASE}/statistics/events/upcoming"
EVENTS_COMPLETED = f"{BASE}/statistics/events/completed?page=all"

_ID = r"([0-9a-f]{16})"
_RE_EVENT = re.compile(r"/event-details/" + _ID + r"\b")
_RE_FIGHTER = re.compile(r"/fighter-details/" + _ID + r"\b")
_RE_FIGHT = re.compile(r"/fight-details/" + _ID + r"\b")

WEIGHT_CLASSES = (
    "Women's Strawweight", "Women's Flyweight", "Women's Bantamweight",
    "Women's Featherweight", "Strawweight", "Flyweight", "Bantamweight", "Featherweight",
    "Lightweight", "Welterweight", "Middleweight", "Light Heavyweight", "Heavyweight",
    "Catch Weight", "Open Weight",
)


class ParseError(ValueError):
    pass


class SourceBlockedError(RuntimeError):
    """A fonte devolveu uma página de verificação anti-robô em vez de conteúdo.

    O CornerLab não tenta contornar esse tipo de proteção (exigiria executar JavaScript
    remoto e iria contra a intenção do site). A coleta para com erro explícito.
    """


_CHALLENGE_MARKERS = (
    "checking your browser",
    "this site requires javascript",
    "cf-browser-verification",
    "challenge-platform",
    "just a moment...",
)


def ensure_not_challenge(html: str) -> None:
    head = html[:20000].lower()
    if any(m in head for m in _CHALLENGE_MARKERS):
        raise SourceBlockedError(
            "UFCStats respondeu com verificação de navegador (anti-robô). Coleta interrompida."
        )


def event_url(event_id: str) -> str:
    return f"{BASE}/event-details/{_require_id(event_id)}"


def fighter_url(fighter_id: str) -> str:
    return f"{BASE}/fighter-details/{_require_id(fighter_id)}"


def _require_id(value: str) -> str:
    if not re.fullmatch(r"[0-9a-f]{16}", value or ""):
        raise ParseError(f"identificador inválido: {value!r}")
    return value


# ---------------------------------------------------------------- helpers de texto

def clean(text: str | None) -> str | None:
    if text is None:
        return None
    t = " ".join(text.split())
    return None if t in ("", "--", "---", "N/A") else t


def node_text(node: Node | None) -> str | None:
    return clean(node.text(separator=" ")) if node is not None else None


def parse_date(text: str | None) -> date | None:
    t = clean(text)
    if not t:
        return None
    t = t.replace(".", "").replace("Sept ", "Sep ")
    for fmt in ("%b %d, %Y", "%B %d, %Y", "%b %d %Y", "%B %d %Y"):
        try:
            return datetime.strptime(t, fmt).date()
        except ValueError:
            continue
    raise ParseError(f"data em formato desconhecido: {text!r}")


def parse_height_cm(text: str | None) -> float | None:
    t = clean(text)
    if not t:
        return None
    m = re.fullmatch(r"(\d)'\s*(\d{1,2})\"?", t)
    if not m:
        raise ParseError(f"altura em formato desconhecido: {text!r}")
    inches = int(m.group(1)) * 12 + int(m.group(2))
    return round(inches * 2.54, 1)


def parse_reach_cm(text: str | None) -> float | None:
    t = clean(text)
    if not t:
        return None
    m = re.fullmatch(r"(\d{2,3}(?:\.\d)?)\"?", t)
    if not m:
        raise ParseError(f"envergadura em formato desconhecido: {text!r}")
    return round(float(m.group(1)) * 2.54, 1)


def parse_weight_kg(text: str | None) -> float | None:
    t = clean(text)
    if not t:
        return None
    m = re.fullmatch(r"(\d{2,3})\s*lbs\.?", t)
    if not m:
        raise ParseError(f"peso em formato desconhecido: {text!r}")
    return round(int(m.group(1)) * 0.45359237, 1)


def parse_fraction(text: str | None) -> float | None:
    t = clean(text)
    if not t:
        return None
    m = re.fullmatch(r"(\d{1,3})%", t)
    if not m:
        raise ParseError(f"percentual em formato desconhecido: {text!r}")
    value = int(m.group(1))
    if value > 100:
        raise ParseError(f"percentual acima de 100: {text!r}")
    return value / 100


def parse_float(text: str | None) -> float | None:
    t = clean(text)
    if not t:
        return None
    try:
        return float(t)
    except ValueError as exc:
        raise ParseError(f"número inválido: {text!r}") from exc


def parse_int(text: str | None) -> int | None:
    t = clean(text)
    if not t:
        return None
    if not t.isdigit():
        raise ParseError(f"inteiro inválido: {text!r}")
    return int(t)


def parse_record(text: str | None) -> dict[str, int]:
    t = clean(text) or ""
    m = re.search(r"(\d+)-(\d+)-(\d+)(?:\s*\((\d+)\s*NC\))?", t)
    if not m:
        raise ParseError(f"cartel em formato desconhecido: {text!r}")
    return {
        "wins": int(m.group(1)), "losses": int(m.group(2)), "draws": int(m.group(3)),
        "no_contests": int(m.group(4) or 0),
    }


def _id_from(pattern: re.Pattern[str], href: str | None) -> str | None:
    if not href:
        return None
    m = pattern.search(href)
    return m.group(1) if m else None


def _cell_pair(td: Node) -> tuple[str | None, str | None]:
    ps = td.css("p")
    a = node_text(ps[0]) if len(ps) > 0 else None
    b = node_text(ps[1]) if len(ps) > 1 else None
    return a, b


# ---------------------------------------------------------------- listas de eventos

@dataclass
class EventRef:
    id: str
    name: str
    date: date | None
    location: str | None


def parse_event_list(html: str) -> list[EventRef]:
    ensure_not_challenge(html)
    tree = HTMLParser(html)
    if tree.css_first("table.b-statistics__table-events") is None:
        raise ParseError("lista de eventos sem a tabela esperada — layout mudou?")
    out: list[EventRef] = []
    for row in tree.css("tr.b-statistics__table-row"):
        link = row.css_first("a.b-link")
        if link is None:
            continue
        event_id = _id_from(_RE_EVENT, link.attributes.get("href"))
        name = node_text(link)
        if not event_id or not name:
            continue
        tds = row.css("td")
        location = node_text(tds[1]) if len(tds) > 1 else None
        out.append(EventRef(
            id=event_id, name=name,
            date=parse_date(node_text(row.css_first("span.b-statistics__date"))),
            location=location,
        ))
    return out


# ---------------------------------------------------------------- detalhe do evento

@dataclass
class ParsedBout:
    id: str
    order: int
    weight_class: str | None
    title_fight: bool
    a_id: str
    a_name: str
    b_id: str
    b_name: str
    outcome: str | None  # "win" (A venceu), "draw", "nc" ou None (não disputada)
    method: str | None
    method_detail: str | None
    round: int | None
    time: str | None


@dataclass
class ParsedEvent:
    id: str
    name: str
    date: date | None
    location: str | None
    bouts: list[ParsedBout] = field(default_factory=list)


def _box_items(tree: HTMLParser) -> dict[str, str | None]:
    items: dict[str, str | None] = {}
    for li in tree.css("li.b-list__box-list-item"):
        title_node = li.css_first("i.b-list__box-item-title")
        if title_node is None:
            continue
        title = (node_text(title_node) or "").rstrip(":").strip().lower()
        full = li.text(separator=" ")
        raw_title = title_node.text(separator=" ")
        value = clean(full.replace(raw_title, "", 1))
        if title:
            items[title] = value
    return items


def parse_event(event_id: str, html: str) -> ParsedEvent:
    _require_id(event_id)
    ensure_not_challenge(html)
    tree = HTMLParser(html)
    name = node_text(tree.css_first("span.b-content__title-highlight"))
    if not name:
        raise ParseError("evento sem nome — estrutura da página mudou?")
    items = _box_items(tree)
    event = ParsedEvent(
        id=event_id, name=name,
        date=parse_date(items.get("date")),
        location=items.get("location"),
    )
    rows = [r for r in tree.css("tr.b-fight-details__table-row") if r.attributes.get("data-link")]
    for order, row in enumerate(rows):
        fight_id = _id_from(_RE_FIGHT, row.attributes.get("data-link"))
        tds = row.css("td")
        if not fight_id or len(tds) < 2:
            raise ParseError(f"linha de luta inválida no evento {event_id}")
        links = [a for a in tds[1].css("a") if _RE_FIGHTER.search(a.attributes.get("href") or "")]
        if len(links) != 2:
            raise ParseError(f"luta {fight_id} sem os dois lutadores")
        a_id = _id_from(_RE_FIGHTER, links[0].attributes.get("href"))
        b_id = _id_from(_RE_FIGHTER, links[1].attributes.get("href"))
        flags = [node_text(f) for f in tds[0].css("i.b-flag__text")]
        flags = [f.lower() for f in flags if f]
        outcome: str | None = None
        if "draw" in flags:
            outcome = "draw"
        elif "nc" in flags:
            outcome = "nc"
        elif "win" in flags:
            outcome = "win"

        weight_class, title_fight = None, False
        method = method_detail = time_ = None
        round_ = None
        for idx, td in enumerate(tds[2:], start=2):
            txt = node_text(td) or ""
            if weight_class is None and any(txt.startswith(w) or w in txt for w in WEIGHT_CLASSES):
                weight_class = next(w for w in WEIGHT_CLASSES if w in txt)
                title_fight = any("belt" in (img.attributes.get("src") or "")
                                  for img in td.css("img")) or "Title" in txt
                rest = tds[idx + 1:]
                if outcome is not None and len(rest) >= 3:
                    method, method_detail = _cell_pair(rest[0])
                    round_ = parse_int(node_text(rest[1]))
                    time_ = node_text(rest[2])
                break
        event.bouts.append(ParsedBout(
            id=fight_id, order=order, weight_class=weight_class, title_fight=title_fight,
            a_id=a_id or "", a_name=node_text(links[0]) or "",
            b_id=b_id or "", b_name=node_text(links[1]) or "",
            outcome=outcome, method=method, method_detail=method_detail,
            round=round_, time=time_,
        ))
    return event


# ---------------------------------------------------------------- detalhe do lutador

_CAREER_KEYS = {
    "slpm": ("sig_strikes_landed_per_min", parse_float),
    "str. acc.": ("sig_strike_accuracy", parse_fraction),
    "sapm": ("sig_strikes_absorbed_per_min", parse_float),
    "str. def": ("sig_strike_defense", parse_fraction),
    "td avg.": ("takedowns_per_15", parse_float),
    "td acc.": ("takedown_accuracy", parse_fraction),
    "td def.": ("takedown_defense", parse_fraction),
    "sub. avg.": ("submissions_per_15", parse_float),
}

_OUTCOMES = {"win": "win", "loss": "loss", "draw": "draw", "nc": "nc", "next": "upcoming"}


def parse_fighter(fighter_id: str, html: str) -> dict:
    """Devolve um dicionário cru (ainda sem métricas derivadas nem proveniência)."""
    _require_id(fighter_id)
    ensure_not_challenge(html)
    tree = HTMLParser(html)
    name = node_text(tree.css_first("span.b-content__title-highlight"))
    if not name:
        raise ParseError("lutador sem nome — estrutura da página mudou?")
    items = _box_items(tree)
    career: dict[str, float | None] = {}
    for key, (field_name, fn) in _CAREER_KEYS.items():
        career[field_name] = fn(items.get(key))

    fights: list[dict] = []
    for row in tree.css("tr.b-fight-details__table-row"):
        fight_id = _id_from(_RE_FIGHT, row.attributes.get("data-link"))
        if not fight_id:
            continue
        tds = row.css("td")
        flag = (node_text(tds[0].css_first("i.b-flag__text")) if tds else None) or ""
        flag = flag.lower()
        if len(tds) < 10:
            if flag == "next":
                continue  # luta agendada com layout reduzido: vem do card do evento
            raise ParseError(f"linha de histórico incompleta ({fight_id})")
        if flag not in _OUTCOMES:
            raise ParseError(f"resultado desconhecido {flag!r} ({fight_id})")
        outcome = _OUTCOMES[flag]
        opp = [a for a in tds[1].css("a") if _RE_FIGHTER.search(a.attributes.get("href") or "")]
        opp_link = opp[1] if len(opp) > 1 else None
        ev_link = tds[6].css_first("a")
        _, ev_date = _cell_pair(tds[6])
        kd = _cell_pair(tds[2])
        st = _cell_pair(tds[3])
        td = _cell_pair(tds[4])
        sb = _cell_pair(tds[5])
        method, method_detail = _cell_pair(tds[7])
        fights.append({
            "fight_id": fight_id,
            "event_id": _id_from(_RE_EVENT, ev_link.attributes.get("href") if ev_link else None),
            "event_name": node_text(ev_link) or "",
            "date": parse_date(ev_date),
            "opponent_id": (_id_from(_RE_FIGHTER, opp_link.attributes.get("href"))
                            if opp_link else None),
            "opponent_name": node_text(opp_link) if opp_link else (_cell_pair(tds[1])[1] or ""),
            "outcome": outcome,
            "method": method if outcome != "upcoming" else None,
            "method_detail": method_detail if outcome != "upcoming" else None,
            "round": parse_int(node_text(tds[8])) if outcome != "upcoming" else None,
            "time": node_text(tds[9]) if outcome != "upcoming" else None,
            "knockdowns": parse_int(kd[0]), "knockdowns_against": parse_int(kd[1]),
            "sig_strikes": parse_int(st[0]), "sig_strikes_against": parse_int(st[1]),
            "takedowns": parse_int(td[0]), "takedowns_against": parse_int(td[1]),
            "sub_attempts": parse_int(sb[0]), "sub_attempts_against": parse_int(sb[1]),
        })

    return {
        "id": fighter_id,
        "name": name,
        "nickname": node_text(tree.css_first("p.b-content__Nickname")),
        "record": parse_record(node_text(tree.css_first("span.b-content__title-record"))),
        "height_cm": parse_height_cm(items.get("height")),
        "weight_kg": parse_weight_kg(items.get("weight")),
        "reach_cm": parse_reach_cm(items.get("reach")),
        "stance": items.get("stance"),
        "date_of_birth": parse_date(items.get("dob")),
        "career": career,
        "fights": fights,
    }
