"""Cards futuros: Wikipédia + confirmações com fonte + ligação com o banco.

Ordem de confiança:
1. Confirmações manuais (`data/upcoming/confirmations.csv`), cada uma com link de notícia e data.
   Servem para trocas de última hora que a Wikipédia ainda não refletiu.
2. Wikipédia (estrutura do card, data, local).

Ligação de nomes com o banco (sem palpite):
- nome idêntico (ignorando acentos e maiúsculas) a um único lutador → ligado;
- apelido registrado em `data/upcoming/aliases.csv` (com fonte) → ligado;
- caso contrário → exibido sem estatística ("sem dados na base").
"""

from __future__ import annotations

import csv
import hashlib
import re
import unicodedata
from dataclasses import asdict, dataclass, field
from datetime import date
from pathlib import Path
from urllib.parse import unquote

from .sources.ufcstats import WEIGHT_CLASSES
from .sources.wikipedia import WikiEvent

ACTIONS = {"substituir", "adicionar", "remover", "nota"}
WEIGHT_CLASSES_ALIASES = {"catchweight": "Catch Weight", "catch weight": "Catch Weight"}


class ConfirmationError(ValueError):
    pass


def norm(name: str) -> str:
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return " ".join(re.sub(r"[^a-z ]", " ", s).split())


def ekey(s: str) -> str:
    """Chave de evento: como norm(), mas preserva números ("UFC 335" ≠ "UFC 336")."""
    t = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return " ".join(re.sub(r"[^a-z0-9 ]", " ", t).split())


def stable_id(*parts: str) -> str:
    return hashlib.sha256(":".join(parts).encode()).hexdigest()[:16]


def weight_class(raw: str | None) -> str | None:
    raw = raw or ""
    for alias, wc in WEIGHT_CLASSES_ALIASES.items():
        if alias.lower() in raw.lower():
            return wc
    for wc in WEIGHT_CLASSES:
        if wc.lower() in raw.lower():
            return wc
    return None


@dataclass
class SourceRef:
    label: str
    url: str


@dataclass
class UpBout:
    id: str
    order: int
    segment: str | None
    weight_class: str | None
    a_name: str
    b_name: str
    a_id: str | None = None
    b_id: str | None = None
    note: str | None = None
    sources: list[SourceRef] = field(default_factory=list)


@dataclass
class UpEvent:
    id: str
    name: str
    date: date | None
    location: str | None
    source_url: str
    revid: int | None
    bouts: list[UpBout]

    def to_json(self) -> dict:
        d = asdict(self)
        d["date"] = self.date.isoformat() if self.date else None
        return d

    @staticmethod
    def from_json(d: dict) -> UpEvent:
        bouts = [UpBout(**{**b, "sources": [SourceRef(**s) for s in b["sources"]]}) for b in d["bouts"]]
        return UpEvent(id=d["id"], name=d["name"],
                       date=date.fromisoformat(d["date"]) if d["date"] else None,
                       location=d["location"], source_url=d["source_url"], revid=d["revid"],
                       bouts=bouts)


@dataclass
class Confirmation:
    event: str
    action: str
    a_name: str
    b_name: str
    replaces: str
    weight: str
    note: str
    sources: list[str]
    confirmed_on: date


def load_confirmations(path: Path | None) -> list[Confirmation]:
    if not path or not path.is_file():
        return []
    out = []
    with path.open(encoding="utf-8", newline="") as fh:
        for i, row in enumerate(csv.DictReader(fh), start=2):
            action = (row.get("acao") or "").strip().lower()
            urls = (row.get("fontes") or "").split()
            if action not in ACTIONS:
                raise ConfirmationError(f"linha {i}: ação desconhecida {action!r}")
            if not urls or not all(re.match(r"^https://[^\s]+$", u) for u in urls):
                raise ConfirmationError(f"linha {i}: toda confirmação precisa de fonte https")
            try:
                when = date.fromisoformat((row.get("data_confirmacao") or "").strip())
            except ValueError as exc:
                raise ConfirmationError(f"linha {i}: data inválida") from exc
            out.append(Confirmation(
                event=(row.get("evento") or "").strip(), action=action,
                a_name=(row.get("lutador_a") or "").strip(), b_name=(row.get("lutador_b") or "").strip(),
                replaces=(row.get("substitui") or "").strip(), weight=(row.get("categoria") or "").strip(),
                note=(row.get("observacao") or "").strip(), sources=urls, confirmed_on=when,
            ))
    return out


def load_aliases(path: Path | None) -> dict[str, str]:
    if not path or not path.is_file():
        return {}
    out = {}
    with path.open(encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            fid = (row.get("fighter_id") or "").strip()
            if re.fullmatch(r"[0-9a-f]{16}", fid) and (row.get("fonte") or "").startswith("https://"):
                out[norm(row.get("nome_fonte") or "")] = fid
    return out


def _source_label(url: str) -> str:
    host = re.sub(r"^https://(www\.)?", "", url).split("/")[0]
    return {"en.wikipedia.org": "Wikipédia"}.get(host, host)


def build(wiki_events: list[WikiEvent], confirmations: list[Confirmation],
          aliases: dict[str, str], fighters_by_name: dict[str, list[str]]) -> list[UpEvent]:
    def resolve(name: str) -> str | None:
        key = norm(name)
        if key in aliases:
            return aliases[key]
        ids = fighters_by_name.get(key, [])
        return ids[0] if len(ids) == 1 else None

    def matches(ev: UpEvent, ref: str) -> bool:
        r = ekey(ref)
        title = ev.source_url.rsplit("/", 1)[-1].replace("_", " ")
        return bool(r) and r in (ekey(ev.name), ekey(unquote(title)))

    def has_bout(ev: UpEvent, *names: str) -> bool:
        want = {norm(n) for n in names if n}
        return bool(want) and any(want <= {norm(b.a_name), norm(b.b_name)} for b in ev.bouts)

    def target_event(c: Confirmation) -> UpEvent | None:
        by_name = [e for e in events if matches(e, c.event)]
        if by_name:
            return by_name[0]
        # Página renomeada (comum quando a luta principal muda): acha o evento pela própria luta.
        if c.action == "substituir":
            found = [e for e in events if has_bout(e, c.replaces, c.a_name)]
        elif c.action in ("nota", "remover"):
            found = [e for e in events if has_bout(e, c.a_name, c.b_name)]
        else:
            found = []
        return found[0] if len(found) == 1 else None

    events: list[UpEvent] = []
    for w in wiki_events:
        eid = stable_id("wikipedia", w.title)
        wiki_ref = SourceRef("Wikipédia", w.url)
        location = ", ".join(x for x in (w.venue, w.city) if x) or None
        ev = UpEvent(id=eid, name=w.name, date=w.date, location=location, source_url=w.url,
                     revid=w.revid, bouts=[])
        for i, b in enumerate(w.bouts):
            ev.bouts.append(UpBout(
                id=stable_id(eid, norm(b.a_name), norm(b.b_name)), order=i, segment=b.segment,
                weight_class=weight_class(b.weight_raw), a_name=b.a_name, b_name=b.b_name,
                note=b.note, sources=[wiki_ref],
            ))
        events.append(ev)

    for c in sorted(confirmations, key=lambda c: c.confirmed_on):
        target = target_event(c)
        if target is None:
            continue  # evento já passou, ainda não existe na Wikipédia ou referência ambígua
        ev = target
        refs = [SourceRef(_source_label(u), u) for u in c.sources]
        if c.action == "substituir":
            for b in ev.bouts:
                names = {norm(b.a_name), norm(b.b_name)}
                if norm(c.replaces) in names and (norm(c.a_name) in names or not c.a_name):
                    keep = b.a_name if norm(b.b_name) == norm(c.replaces) else b.b_name
                    b.a_name, b.b_name = (c.a_name or keep), c.b_name
                    if b.order == 0:
                        # Luta principal trocada: o nome do evento acompanha ("A vs. B").
                        old_last = c.replaces.split()[-1]
                        new_last = c.b_name.split()[-1]
                        ev.name = re.sub(rf"\b{re.escape(old_last)}\b", new_last, ev.name)
                    b.id = stable_id(ev.id, norm(b.a_name), norm(b.b_name))
                    b.weight_class = weight_class(c.weight) or b.weight_class
                    b.note = c.note or b.note
                    b.sources = refs + b.sources
                    break
        elif c.action == "adicionar":
            ev.bouts.append(UpBout(
                id=stable_id(ev.id, norm(c.a_name), norm(c.b_name)), order=len(ev.bouts),
                segment=None, weight_class=weight_class(c.weight), a_name=c.a_name,
                b_name=c.b_name, note=c.note or None, sources=refs))
        elif c.action == "remover":
            ev.bouts = [b for b in ev.bouts
                        if {norm(b.a_name), norm(b.b_name)} != {norm(c.a_name), norm(c.b_name)}]
        elif c.action == "nota":
            for b in ev.bouts:
                if {norm(b.a_name), norm(b.b_name)} == {norm(c.a_name), norm(c.b_name)}:
                    b.note = c.note
                    b.sources = refs + b.sources

    for ev in events:
        for i, b in enumerate(ev.bouts):
            b.order = i
            b.a_id, b.b_id = resolve(b.a_name), resolve(b.b_name)
            if b.a_id and b.a_id == b.b_id:
                b.b_id = None
    return [e for e in events if e.bouts]
