"""Orquestração: COLETA → VALIDAÇÃO → NORMALIZAÇÃO → STAGING → (publicação em publish.py)."""

from __future__ import annotations

import json
import logging
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from pydantic import ValidationError

from .config import Settings
from .http import FetchError, SafeClient
from .metrics import derive, neutralize_empty_career
from .models import Bout, BoutResult, Event, FighterProfile, Provenance
from .publish import Snapshot
from .sources import ufcstats as uf

log = logging.getLogger("cornerlab.collect")


class Staging:
    """Guarda a matéria-prima de cada execução para auditoria e reprocessamento."""

    def __init__(self, root: Path, run_id: str) -> None:
        self.dir = root / run_id
        self.dir.mkdir(parents=True, exist_ok=True)
        self.log_path = self.dir / "run.jsonl"

    def record(self, kind: str, **data: object) -> None:
        entry = {"at": datetime.now(UTC).isoformat(), "kind": kind, **data}
        with self.log_path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(entry, ensure_ascii=False, default=str) + "\n")

    def save_raw(self, name: str, text: str) -> None:
        raw = self.dir / "raw"
        raw.mkdir(exist_ok=True)
        (raw / f"{name}.html").write_text(text, encoding="utf-8")


def _result_for(b: uf.ParsedBout) -> BoutResult | None:
    if b.outcome is None:
        return None
    return BoutResult(
        winner_id=b.a_id if b.outcome == "win" else None,
        outcome=b.outcome,  # type: ignore[arg-type]
        method=b.method, method_detail=b.method_detail, round=b.round, time=b.time,
    )


def collect(settings: Settings, client: SafeClient, staging: Staging,
            today: date | None = None, save_raw: bool = False) -> Snapshot:
    today = today or datetime.now(UTC).date()
    plan = settings.plan
    quarantined: list[str] = []

    refs: list[tuple[uf.EventRef, str]] = []
    if plan.upcoming:
        page = client.get(uf.EVENTS_UPCOMING)
        refs += [(r, "upcoming") for r in uf.parse_event_list(page.text)]
    page = client.get(uf.EVENTS_COMPLETED)
    completed = [r for r in uf.parse_event_list(page.text)
                 if r.date is None or r.date < today]
    refs += [(r, "completed") for r in completed[: plan.recent_completed_events]]
    staging.record("event_refs", count=len(refs))

    events: list[Event] = []
    weight_class_by_fighter: dict[str, tuple[date, str]] = {}
    fighter_ids: list[str] = []
    for ref, status in refs:
        try:
            res = client.get(uf.event_url(ref.id))
            if save_raw:
                staging.save_raw(f"event-{ref.id}", res.text)
            parsed = uf.parse_event(ref.id, res.text)
            # Evento "futuro" com data já passada há mais de 2 dias é inconsistente.
            if status == "upcoming" and parsed.date and parsed.date < today - timedelta(days=2):
                raise uf.ParseError("evento listado como futuro com data passada")
            bouts = [
                Bout(id=b.id, order=b.order, weight_class=b.weight_class,
                     title_fight=b.title_fight, a_id=b.a_id, a_name=b.a_name,
                     b_id=b.b_id, b_name=b.b_name,
                     result=_result_for(b) if status == "completed" else None)
                for b in parsed.bouts
            ]
            events.append(Event(
                id=parsed.id, name=parsed.name, date=parsed.date or ref.date,
                location=parsed.location or ref.location, status=status, bouts=bouts,
                provenance=Provenance(source_id="ufcstats", source_url=res.url,
                                      collected_at=datetime.now(UTC),
                                      content_sha256=res.sha256),
            ))
            ev_date = parsed.date or ref.date or date.min
            for b in bouts:
                for fid in (b.a_id, b.b_id):
                    if fid not in fighter_ids:
                        fighter_ids.append(fid)
                    prev = weight_class_by_fighter.get(fid)
                    if b.weight_class and (prev is None or ev_date >= prev[0]):
                        weight_class_by_fighter[fid] = (ev_date, b.weight_class)
        except (FetchError, uf.ParseError, ValidationError) as exc:
            quarantined.append(f"event:{ref.id}:{type(exc).__name__}")
            staging.record("quarantine", entity="event", id=ref.id, error=str(exc)[:500])

    fighters: list[FighterProfile] = []
    for fid in fighter_ids[: plan.max_fighters]:
        try:
            res = client.get(uf.fighter_url(fid))
            if save_raw:
                staging.save_raw(f"fighter-{fid}", res.text)
            raw = neutralize_empty_career(uf.parse_fighter(fid, res.text))
            wc = weight_class_by_fighter.get(fid)
            fighters.append(FighterProfile(
                **raw,
                weight_class=wc[1] if wc else None,
                derived=derive(raw),
                provenance=Provenance(source_id="ufcstats", source_url=res.url,
                                      collected_at=datetime.now(UTC),
                                      content_sha256=res.sha256),
            ))
        except (FetchError, uf.ParseError, ValidationError) as exc:
            quarantined.append(f"fighter:{fid}:{type(exc).__name__}")
            staging.record("quarantine", entity="fighter", id=fid, error=str(exc)[:500])

    # Um evento só é publicado se todos os seus lutadores tiverem perfil válido.
    ok = {f.id for f in fighters}
    publishable: list[Event] = []
    for ev in events:
        missing = [fid for b in ev.bouts for fid in (b.a_id, b.b_id) if fid not in ok]
        if missing:
            quarantined.append(f"event:{ev.id}:lutadores-sem-perfil")
            staging.record("quarantine", entity="event", id=ev.id, missing=missing[:10])
            continue
        publishable.append(ev)

    staging.record("summary", events=len(publishable), fighters=len(fighters),
                   quarantined=len(quarantined), requests=client.requests_made)
    return Snapshot(fighters=fighters, events=publishable, quarantined=quarantined)
