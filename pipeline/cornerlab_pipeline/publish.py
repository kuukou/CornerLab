"""Validação cruzada, guardas de publicação, quarentena e escrita atômica do snapshot."""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import tempfile
from dataclasses import dataclass, field
from datetime import UTC, datetime
from datetime import date as dt_date
from pathlib import Path

from pydantic import BaseModel

from . import SCHEMA_VERSION
from .config import PublishGuards
from .models import Event, EventSummary, FighterProfile, Manifest, SourceInfo

UFCSTATS_SOURCE = SourceInfo(
    id="ufcstats",
    name="UFCStats",
    url="https://www.ufcstats.com",
    usage_notes=(
        "Estatísticas oficiais do UFC publicadas pela FightMetric/UFCStats. Coleta com "
        "baixa frequência, identificação do robô e cache. Os termos de uso devem ser "
        "revisados antes de uso comercial (ver docs/data-sources.md)."
    ),
)

MIRROR_SOURCE = SourceInfo(
    id="ufcstats_mirror",
    name="UFCStats (via espelho público em CSV)",
    url="https://github.com/Greco1899/scrape_ufc_stats",
    usage_notes=(
        "Estatísticas oficiais do UFCStats, obtidas do espelho público em CSV mantido por "
        "terceiros. Somente os dados são usados; cada linha é validada e as médias de carreira "
        "são recalculadas pelo CornerLab a partir das estatísticas por round."
    ),
)

WIKIPEDIA_SOURCE = SourceInfo(
    id="wikipedia",
    name="Wikipédia (cards anunciados)",
    url="https://en.wikipedia.org/wiki/List_of_UFC_events",
    usage_notes=(
        "Estrutura dos cards futuros (CC BY-SA 4.0). Trocas de última hora são confirmadas por "
        "notícias, com link em cada luta. O site do UFC não é coletado: seus termos proíbem robôs."
    ),
)

FIXTURE_SOURCE = SourceInfo(
    id="fixture",
    name="Dados de demonstração",
    url="https://github.com/kuukou/CornerLab",
    usage_notes="Dados fictícios para desenvolvimento. Bloqueados em builds de produção.",
)


class PublishBlockedError(RuntimeError):
    pass


@dataclass
class Snapshot:
    fighters: list[FighterProfile]
    events: list[Event]
    is_fixture: bool = False
    quarantined: list[str] = field(default_factory=list)
    source: SourceInfo | None = None
    revision: str | None = None


def cross_validate(snap: Snapshot) -> list[str]:
    """Erros que impedem publicação (referências quebradas, duplicidades)."""
    errors: list[str] = []
    fighter_ids = {f.id for f in snap.fighters}
    if len(fighter_ids) != len(snap.fighters):
        errors.append("lutadores duplicados")
    event_ids = [e.id for e in snap.events]
    if len(set(event_ids)) != len(event_ids):
        errors.append("eventos duplicados")
    seen_bouts: set[str] = set()
    for ev in snap.events:
        for b in ev.bouts:
            if b.id in seen_bouts:
                errors.append(f"luta {b.id} aparece em mais de um evento")
            seen_bouts.add(b.id)
            for fid in (b.a_id, b.b_id):
                if fid is not None and fid not in fighter_ids:
                    errors.append(f"evento {ev.id}: lutador {fid} sem perfil publicado")
            if ev.status == "upcoming" and b.result is not None:
                errors.append(f"evento futuro {ev.id} com resultado em {b.id}")
    return errors


def apply_guards(new: Snapshot, previous: Snapshot | None, guards: PublishGuards) -> Snapshot:
    """Compara com o snapshot anterior. Itens suspeitos voltam para a versão anterior
    (quarentena); quedas bruscas de volume bloqueiam a publicação inteira."""
    if previous is None or previous.is_fixture:
        return new
    for kind, new_n, old_n, limit in (
        ("lutadores", len(new.fighters), len(previous.fighters), guards.max_fighter_drop_ratio),
        ("eventos", len(new.events), len(previous.events), guards.max_event_drop_ratio),
    ):
        if old_n and (old_n - new_n) / old_n > limit:
            raise PublishBlockedError(
                f"queda suspeita de {kind}: {old_n} → {new_n}. Revisão humana necessária."
            )

    prev_by_id = {f.id: f for f in previous.fighters}
    fighters: list[FighterProfile] = []
    quarantined = list(new.quarantined)
    for f in new.fighters:
        old = prev_by_id.get(f.id)
        if old and not guards.allow_record_regression and (
            f.record.wins < old.record.wins or f.record.losses < old.record.losses
        ):
            quarantined.append(f"fighter:{f.id}:regressao-de-cartel")
            fighters.append(old)
            continue
        fighters.append(f)
    # Lutadores que existiam antes e não vieram nesta coleta são mantidos
    new_ids = {f.id for f in fighters}
    fighters.extend(old for fid, old in prev_by_id.items() if fid not in new_ids)

    prev_events = {e.id: e for e in previous.events}
    events = list(new.events)
    new_event_ids = {e.id for e in events}
    # Só eventos concluídos são preservados; um evento futuro que sumiu da fonte
    # (cancelado/renomeado) não deve continuar aparecendo como agendado.
    events.extend(e for eid, e in prev_events.items()
                  if eid not in new_event_ids and e.status == "completed")
    return Snapshot(fighters=fighters, events=events, is_fixture=new.is_fixture,
                    quarantined=quarantined, source=new.source, revision=new.revision)


def _dump(model: BaseModel | list | dict) -> bytes:
    if isinstance(model, BaseModel):
        data = model.model_dump(mode="json")
    elif isinstance(model, list):
        data = [m.model_dump(mode="json") if isinstance(m, BaseModel) else m for m in model]
    else:
        data = model
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode()


def write_snapshot(snap: Snapshot, out_dir: Path) -> Manifest:
    errors = cross_validate(snap)
    if errors:
        raise PublishBlockedError("; ".join(errors[:20]))

    files: dict[str, bytes] = {}
    # Futuros primeiro (do mais próximo ao mais distante, sem data no fim); depois concluídos,
    # do mais recente ao mais antigo.
    upcoming = sorted((e for e in snap.events if e.status == "upcoming"),
                      key=lambda e: (e.date is None, e.date or dt_date.max))
    done = sorted((e for e in snap.events if e.status != "upcoming"),
                  key=lambda e: (e.date is not None, e.date or dt_date.min), reverse=True)
    events = upcoming + done
    files["events.json"] = _dump([EventSummary.of(e) for e in events])
    for e in events:
        files[f"events/{e.id}.json"] = _dump(e)
    summaries = sorted((f.summary() for f in snap.fighters), key=lambda s: s.name)
    files["fighters/index.json"] = _dump(summaries)
    for f in snap.fighters:
        files[f"fighters/{f.id}.json"] = _dump(f)

    manifest = Manifest(
        schema_version=SCHEMA_VERSION,
        generated_at=datetime.now(UTC),
        is_fixture=snap.is_fixture,
        sources=([FIXTURE_SOURCE] if snap.is_fixture else
                 [snap.source or UFCSTATS_SOURCE]
                 + ([WIKIPEDIA_SOURCE] if any(e.status == "upcoming" for e in events) else [])),
        counts={"fighters": len(snap.fighters), "events": len(snap.events),
                "bouts": sum(len(e.bouts) for e in snap.events)},
        files={k: hashlib.sha256(v).hexdigest() for k, v in sorted(files.items())},
        quarantined=sorted(set(snap.quarantined)),
        source_revision=snap.revision,
    )
    files["manifest.json"] = _dump(manifest)

    # Escrita atômica: monta tudo num diretório temporário e troca de uma vez.
    out_dir = out_dir.resolve()
    out_dir.parent.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix=".snapshot-", dir=out_dir.parent))
    try:
        for rel, content in files.items():
            target = tmp / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
        backup = out_dir.with_name(out_dir.name + ".previous")
        if backup.exists():
            shutil.rmtree(backup)
        if out_dir.exists():
            os.replace(out_dir, backup)
        os.replace(tmp, out_dir)
        if backup.exists():
            shutil.rmtree(backup)
    finally:
        if tmp.exists():
            shutil.rmtree(tmp, ignore_errors=True)
    return manifest


def load_snapshot(dir_: Path) -> Snapshot | None:
    manifest_path = dir_ / "manifest.json"
    if not manifest_path.exists():
        return None
    manifest = Manifest.model_validate_json(manifest_path.read_text("utf-8"))
    for rel, digest in manifest.files.items():
        actual = hashlib.sha256((dir_ / rel).read_bytes()).hexdigest()
        if actual != digest:
            raise PublishBlockedError(f"integridade violada em {rel}")
    events = [
        Event.model_validate_json((dir_ / rel).read_text("utf-8"))
        for rel in manifest.files
        if rel.startswith("events/")
    ]
    fighters = [
        FighterProfile.model_validate_json((dir_ / rel).read_text("utf-8"))
        for rel in manifest.files
        if rel.startswith("fighters/") and rel != "fighters/index.json"
    ]
    return Snapshot(fighters=fighters, events=events, is_fixture=manifest.is_fixture,
                    quarantined=list(manifest.quarantined), revision=manifest.source_revision)
