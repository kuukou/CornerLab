"""Cards anunciados a partir da Wikipédia (API pública, conteúdo CC BY-SA 4.0).

Por que Wikipédia: licença aberta, API oficial e histórico de revisões. O site do UFC
proíbe robôs e o uso do conteúdo em bancos de dados (termos de uso), então não é coletado.
Trocas de última hora que a Wikipédia ainda não refletiu entram pela camada de confirmações
(`data/upcoming/confirmations.csv`), sempre com a notícia que comprova.

Formato lido: páginas de evento usam os templates {{MMAevent card|...}} e
{{MMAevent bout|categoria|lutador A|vs.|lutador B|...}}. Se o formato mudar, o parser falha de
forma explícita e o snapshot anterior de cards futuros é mantido.
"""

from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass, field
from datetime import date
from urllib.parse import quote

from ..config import HttpPolicy
from ..http import SafeClient

API = "https://en.wikipedia.org/w/api.php"
LIST_PAGE = "List of UFC events"
ARTICLE = "https://en.wikipedia.org/wiki/{}"

WIKI_POLICY = HttpPolicy(
    allowed_hosts=frozenset({"en.wikipedia.org"}),
    http_allowed_hosts=frozenset(),
    user_agent="CornerLabBot/0.1 (https://github.com/kuukou/CornerLab; statistical analysis)",
    max_response_bytes=6 * 1024 * 1024,
    min_interval_seconds=1.0,
    allowed_content_types=("application/json",),
    accept="application/json",
    accept_encoding="identity",
)

_MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august",
                "september", "october", "november", "december"]
MONTHS = {m: i for i, m in enumerate(_MONTH_NAMES, start=1)}
MONTHS.update({m[:3]: i for i, m in enumerate(_MONTH_NAMES, start=1)})
MONTHS["sept"] = 9


class WikiFormatError(ValueError):
    pass


@dataclass
class WikiBout:
    segment: str | None
    weight_raw: str
    a_name: str
    b_name: str
    note: str | None = None


@dataclass
class WikiEvent:
    title: str
    revid: int | None
    name: str
    date: date | None
    venue: str | None
    city: str | None
    bouts: list[WikiBout] = field(default_factory=list)
    completed: bool = False

    @property
    def url(self) -> str:
        page, _, anchor = self.title.partition("#")
        url = ARTICLE.format(quote(page.replace(" ", "_")))
        return f"{url}#Scheduled_events" if anchor else url


# ------------------------------------------------------------------ limpeza de wikitext

_REF = re.compile(r"<ref[^>/]*/>|<ref[^>]*>.*?</ref>", re.S | re.I)
_COMMENT = re.compile(r"<!--.*?-->", re.S)
_LINK = re.compile(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]")
_TAG = re.compile(r"<[^>]+>")


def strip_wiki(s: str | None) -> str:
    if not s:
        return ""
    s = _COMMENT.sub("", s)
    s = _REF.sub("", s)
    # Templates simples: {{small|x}} -> x ; {{flagicon|BRA}} -> ""
    for _ in range(3):
        s = re.sub(r"\{\{(?:flagicon|flag icon|flagathlete|efn|refn|sfn|cn|citation needed)[^{}]*\}\}",
                   "", s, flags=re.I)
        s = re.sub(r"\{\{(?:small|nowrap|nobr|sort)\|([^{}|]*)(?:\|[^{}]*)?\}\}", r"\1", s, flags=re.I)
    s = _LINK.sub(r"\1", s)
    s = _TAG.sub("", s)
    s = s.replace("&nbsp;", " ").replace("'''", "").replace("''", "")
    s = re.sub(r"\(\s*c\s*\)", "", s)  # marcador de campeão
    return " ".join(s.split()).strip(" ,")


def _split_params(body: str) -> list[str]:
    """Separa parâmetros de template respeitando [[...]] e {{...}} aninhados."""
    out, depth_l, depth_t, cur = [], 0, 0, []
    i = 0
    while i < len(body):
        two = body[i:i + 2]
        if two == "[[":
            depth_l += 1; cur.append(two); i += 2; continue  # noqa: E702
        if two == "]]":
            depth_l -= 1; cur.append(two); i += 2; continue  # noqa: E702
        if two == "{{":
            depth_t += 1; cur.append(two); i += 2; continue  # noqa: E702
        if two == "}}":
            depth_t -= 1; cur.append(two); i += 2; continue  # noqa: E702
        ch = body[i]
        if ch == "|" and depth_l == 0 and depth_t == 0:
            out.append("".join(cur)); cur = []  # noqa: E702
        else:
            cur.append(ch)
        i += 1
    out.append("".join(cur))
    return out


def _templates(text: str, name: str) -> list[tuple[int, list[str]]]:
    """Encontra {{name|...}} (com aninhamento) e devolve (posição, parâmetros)."""
    found = []
    pattern = re.compile(r"\{\{\s*" + re.escape(name) + r"\s*\|", re.I)
    for m in pattern.finditer(text):
        depth, i = 0, m.start()
        while i < len(text):
            if text.startswith("{{", i):
                depth += 1; i += 2; continue  # noqa: E702
            if text.startswith("}}", i):
                depth -= 1; i += 2  # noqa: E702
                if depth == 0:
                    break
                continue
            i += 1
        body = text[m.end():i - 2]
        found.append((m.start(), _split_params(body)))
    return found


def parse_date(raw: str | None) -> date | None:
    raw = _REF.sub("", _COMMENT.sub("", raw or ""))
    # Parâmetros nomeados dentro de templates de data ({{dts|format=mdy|2027|3|6}}) atrapalham.
    for _ in range(3):
        raw = re.sub(r"(\{\{[^{}]*?)\|\s*[a-z_]+\s*=\s*[^|{}]*", r"\1", raw, flags=re.I)
    m = re.search(r"\{\{\s*(?:start date|dts|date)\s*\|\s*(\d{4})\s*\|\s*(\d{1,2})\s*\|\s*(\d{1,2})",
                  raw, re.I)
    if m:
        return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    # {{dts|2027|Mar|6}}: ano, mês por extenso ou abreviado, dia
    m = re.search(r"\{\{\s*(?:start date|dts|date)\s*\|\s*(\d{4})\s*\|\s*([A-Za-z]+)\.?\s*\|\s*(\d{1,2})",
                  raw, re.I)
    if m and m.group(2).lower() in MONTHS:
        return date(int(m.group(1)), MONTHS[m.group(2).lower()], int(m.group(3)))
    raw = re.sub(r"\{\{\s*(?:dts|date|nowrap)\s*\|([^{}]*)\}\}", r"\1", raw, flags=re.I)
    t = strip_wiki(raw).lower().replace(",", " ").replace(".", " ")
    m = re.search(r"([a-z]+)\s+(\d{1,2})\s+(\d{4})", t) or None
    if m and m.group(1) in MONTHS:
        return date(int(m.group(3)), MONTHS[m.group(1)], int(m.group(2)))
    m = re.search(r"(\d{1,2})\s+([a-z]+)\s+(\d{4})", t)
    if m and m.group(2) in MONTHS:
        return date(int(m.group(3)), MONTHS[m.group(2)], int(m.group(1)))
    return None


def _infobox_field(text: str, key: str) -> str | None:
    m = re.search(r"^\s*\|\s*" + key + r"\s*=\s*(.*)$", text, re.M | re.I)
    return m.group(1).strip() if m else None


# ------------------------------------------------------------------ parsers

@dataclass
class ScheduledRow:
    name: str
    title: str | None  # página do evento, quando existe
    date: date | None
    venue: str | None
    location: str | None


def _scheduled_section(list_wikitext: str) -> str:
    m = re.search(r"^==+\s*Scheduled events\s*==+\s*$", list_wikitext, re.M | re.I)
    if not m:
        raise WikiFormatError("seção 'Scheduled events' não encontrada")
    rest = list_wikitext[m.end():]
    nxt = re.search(r"^==[^=].*==\s*$", rest, re.M)
    return rest[: nxt.start()] if nxt else rest


def parse_scheduled_rows(list_wikitext: str) -> list[ScheduledRow]:
    """Linhas da tabela 'Scheduled events': nome, página (se houver), data, local.
    Inclui eventos anunciados que ainda não têm página nem card."""
    rows: list[ScheduledRow] = []
    for chunk in re.split(r"^\s*\|-.*$", _scheduled_section(list_wikitext), flags=re.M):
        lines = [ln for ln in chunk.splitlines() if ln.strip().startswith("|") and not ln.strip().startswith("|}")]
        cells: list[str] = []
        for ln in lines:
            body = ln.strip()[1:]
            cells.extend(c.strip() for c in body.split("||"))
        # descarta atributos de célula ("style=... | conteúdo")
        cells = [c.split("|", 1)[1].strip() if re.match(r"^[a-z-]+\s*=", c) and "|" in c and "[[" not in c.split("|", 1)[0] else c
                 for c in cells]
        if len(cells) < 2:
            continue
        link = re.search(r"\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]", cells[0])
        name = strip_wiki(cells[0])
        if not name.upper().startswith("UFC"):
            continue
        when = parse_date(cells[1]) or next((d for d in (parse_date(c) for c in cells[2:]) if d), None)
        if when is None:
            print(f"Aviso: data não reconhecida para {name!r}: {cells[1][:120]!r}", file=sys.stderr)
        rows.append(ScheduledRow(
            name=name, title=link.group(1).strip() if link else None, date=when,
            venue=strip_wiki(cells[2]) if len(cells) > 2 else None,
            location=strip_wiki(cells[3]) if len(cells) > 3 else None,
        ))
    return rows


def parse_scheduled_titles(list_wikitext: str) -> list[str]:
    """Títulos das páginas de eventos na seção 'Scheduled events' da lista de eventos."""
    m = re.search(r"^==+\s*Scheduled events\s*==+\s*$", list_wikitext, re.M | re.I)
    if not m:
        raise WikiFormatError("seção 'Scheduled events' não encontrada")
    rest = list_wikitext[m.end():]
    nxt = re.search(r"^==[^=].*==\s*$", rest, re.M)
    section = rest[: nxt.start()] if nxt else rest
    titles: list[str] = []
    for link in re.finditer(r"\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]", section):
        title = link.group(1).strip()
        if re.match(r"^UFC\b", title) and title not in titles:
            titles.append(title)
    return titles


def parse_event(title: str, wikitext: str, revid: int | None = None) -> WikiEvent:
    name = strip_wiki(_infobox_field(wikitext, "name")) or title
    ev = WikiEvent(
        title=title, revid=revid, name=name,
        date=parse_date(_infobox_field(wikitext, "date")),
        venue=strip_wiki(_infobox_field(wikitext, "venue")) or None,
        city=strip_wiki(_infobox_field(wikitext, "city")) or None,
    )
    cards = [(pos, strip_wiki(p[0]) if p else None) for pos, p in _templates(wikitext, "MMAevent card")]
    bouts = _templates(wikitext, "MMAevent bout")
    for pos, params in bouts:
        params = [p for p in params if "=" not in p.split("[[")[0]] + [""] * 8  # ignora nomeados
        weight, a, sep, b = (strip_wiki(params[0]), strip_wiki(params[1]),
                             strip_wiki(params[2]).lower(), strip_wiki(params[3]))
        if sep.startswith("def") or sep.startswith("draw") or sep in ("nc", "no contest"):
            ev.completed = True
            continue
        if not sep.startswith("vs") or not a or not b:
            continue
        segment = None
        for cpos, cname in cards:
            if cpos < pos:
                segment = cname
        note = strip_wiki(params[7]) or None
        ev.bouts.append(WikiBout(segment=segment, weight_raw=weight, a_name=a, b_name=b, note=note))
    return ev


# ------------------------------------------------------------------ rede

def fetch_wikitext(client: SafeClient, title: str) -> tuple[str, int | None]:
    url = (f"{API}?action=parse&prop=wikitext%7Crevid&format=json&formatversion=2&redirects=1"
           f"&page={quote(title)}")
    res = client.get(url)
    data = json.loads(res.text)
    if "error" in data:
        raise WikiFormatError(f"API: {data['error'].get('info', 'erro')}")
    parse = data.get("parse") or {}
    text = parse.get("wikitext")
    if not isinstance(text, str):
        raise WikiFormatError("resposta sem wikitext")
    return text, parse.get("revid")


def fetch_upcoming(client: SafeClient, today: date, max_events: int = 14) -> list[WikiEvent]:
    """Todos os eventos agendados da lista. Os que têm página trazem o card; os demais entram
    com data e local, sem lutas ("card a definir")."""
    list_text, list_rev = fetch_wikitext(client, LIST_PAGE)
    rows = parse_scheduled_rows(list_text)
    if not rows:  # tabela em formato inesperado: cai para os links da seção
        rows = [ScheduledRow(name=t, title=t, date=None, venue=None, location=None)
                for t in parse_scheduled_titles(list_text)]
    rows.sort(key=lambda r: (r.date is None, r.date or date.max))
    events: list[WikiEvent] = []
    for row in rows:
        if row.date and row.date < today:
            continue
        if row.title:
            text, revid = fetch_wikitext(client, row.title)
            ev = parse_event(row.title, text, revid)
            ev.date = ev.date or row.date
            ev.venue = ev.venue or row.venue
            ev.city = ev.city or row.location
            if ev.completed:
                continue
        else:
            ev = WikiEvent(title=LIST_PAGE + "#" + row.name, revid=list_rev, name=row.name,
                           date=row.date, venue=row.venue, city=row.location)
        events.append(ev)
        if len(events) >= max_events:
            break
    return events
