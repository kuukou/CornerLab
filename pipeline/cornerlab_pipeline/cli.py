"""Linha de comando do pipeline.

    cornerlab-pipeline collect   --out ../data/published --staging ../.staging
    cornerlab-pipeline fixtures  --out ../data/fixtures
    cornerlab-pipeline verify    --dir ../data/published
"""

from __future__ import annotations

import argparse
import json
import logging
import sys
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path

from .collect import Staging, collect
from .config import Settings
from .http import SafeClient
from .publish import PublishBlockedError, apply_guards, load_snapshot, write_snapshot
from .sources.ufcstats import ParseError, SourceBlockedError


def _cmd_collect(args: argparse.Namespace) -> int:
    settings = Settings()
    settings = replace(settings, plan=replace(
        settings.plan, recent_completed_events=args.recent_events, max_fighters=args.max_fighters,
    ))
    out = Path(args.out)
    previous = load_snapshot(out) if out.exists() else None
    run_id = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    staging = Staging(Path(args.staging), run_id)
    try:
        with SafeClient(settings.http) as client:
            snap = collect(settings, client, staging, save_raw=args.save_raw)
    except SourceBlockedError as exc:
        staging.record("source_blocked", error=str(exc))
        print(f"Fonte bloqueada: {exc} O snapshot anterior foi mantido.", file=sys.stderr)
        return 5
    except ParseError as exc:
        staging.record("layout_changed", error=str(exc))
        print(f"Estrutura da fonte mudou: {exc} O snapshot anterior foi mantido.",
              file=sys.stderr)
        return 6
    if not snap.fighters:
        print("Nenhum lutador válido coletado; publicação bloqueada.", file=sys.stderr)
        return 2
    try:
        merged = apply_guards(snap, previous, settings.guards)
        manifest = write_snapshot(merged, out)
    except PublishBlockedError as exc:
        staging.record("blocked", error=str(exc))
        print(f"Publicação bloqueada: {exc}", file=sys.stderr)
        return 3
    print(json.dumps({"run": run_id, **manifest.counts,
                      "quarantined": len(manifest.quarantined)}))
    return 0


def _cmd_build(args: argparse.Namespace) -> int:
    """Carrega o espelho CSV no banco SQLite e publica o snapshot a partir do banco."""
    from .db import DatabaseBlockedError, build, fighters_by_name, store_upcoming
    from .export import export
    from .http import FetchError
    from .sources.mirror_csv import MirrorError, load
    from .sources.wikipedia import WIKI_POLICY, WikiFormatError, fetch_upcoming
    from .upcoming import ConfirmationError, load_aliases, load_confirmations
    from .upcoming import build as build_upcoming

    try:
        confirmations = load_confirmations(Path(args.confirmations))
        aliases = load_aliases(Path(args.aliases))
        data = load(Path(args.mirror_dir), args.revision,
                    Path(args.overrides) if args.overrides else None)
        result = build(data, Path(args.db))
        upcoming_info = "desligado"
        if args.upcoming:
            try:
                with SafeClient(WIKI_POLICY) as client:
                    wiki = fetch_upcoming(client, datetime.now(UTC).date())
                names = fighters_by_name(Path(args.db))
                events = build_upcoming(wiki, confirmations, aliases, names)
                upcoming_info = f"{store_upcoming(Path(args.db), events, 'wikipedia')} eventos"
            except (FetchError, WikiFormatError, ValueError, KeyError) as exc:
                # Falha na fonte de cards futuros não derruba a carga: mantém os cards anteriores.
                upcoming_info = f"mantidos os anteriores ({type(exc).__name__}: {str(exc)[:160]})"
                print(f"Aviso: cards futuros não atualizados: {exc}", file=sys.stderr)
        snap = export(Path(args.db))
        manifest = write_snapshot(snap, Path(args.out))
    except (MirrorError, DatabaseBlockedError, PublishBlockedError, ConfirmationError) as exc:
        print(f"Carga bloqueada: {exc}", file=sys.stderr)
        return 3
    print(json.dumps({"load": result.load_id, **result.counts, "changes": result.changes,
                      "quarantined": result.quarantined, "upcoming": upcoming_info,
                      "published": manifest.counts}, ensure_ascii=False))
    return 0


def _cmd_fixtures(args: argparse.Namespace) -> int:
    from .fixtures import build

    manifest = write_snapshot(build(), Path(args.out))
    print(json.dumps(manifest.counts))
    return 0


def _cmd_verify(args: argparse.Namespace) -> int:
    try:
        snap = load_snapshot(Path(args.dir))
    except PublishBlockedError as exc:
        print(f"Falha de integridade: {exc}", file=sys.stderr)
        return 3
    if snap is None:
        print("Nenhum snapshot encontrado.", file=sys.stderr)
        return 1
    if args.forbid_fixture and snap.is_fixture:
        print("Snapshot de demonstração não pode ir para produção.", file=sys.stderr)
        return 4
    print(json.dumps({"fighters": len(snap.fighters), "events": len(snap.events),
                      "fixture": snap.is_fixture}))
    return 0


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    p = argparse.ArgumentParser(prog="cornerlab-pipeline")
    sub = p.add_subparsers(dest="cmd", required=True)

    c = sub.add_parser("collect", help="coleta, valida e publica snapshot")
    c.add_argument("--out", default="../data/published")
    c.add_argument("--staging", default="../.staging")
    c.add_argument("--recent-events", type=int, default=6)
    c.add_argument("--max-fighters", type=int, default=400)
    c.add_argument("--save-raw", action="store_true")
    c.set_defaults(fn=_cmd_collect)

    b = sub.add_parser("build", help="carrega o espelho CSV no banco e publica o snapshot")
    b.add_argument("--mirror-dir", required=True)
    b.add_argument("--revision", required=True, help="commit do espelho usado na carga")
    b.add_argument("--db", default="../data/db/cornerlab.sqlite")
    b.add_argument("--out", default="../data/published")
    b.add_argument("--overrides", default="../data/overrides/fighter_links.csv")
    b.add_argument("--confirmations", default="../data/upcoming/confirmations.csv")
    b.add_argument("--aliases", default="../data/upcoming/aliases.csv")
    b.add_argument("--no-upcoming", dest="upcoming", action="store_false",
                   help="não busca cards futuros (uso offline)")
    b.set_defaults(fn=_cmd_build)

    f = sub.add_parser("fixtures", help="gera dados de demonstração")
    f.add_argument("--out", default="../data/fixtures")
    f.set_defaults(fn=_cmd_fixtures)

    v = sub.add_parser("verify", help="verifica integridade de um snapshot")
    v.add_argument("--dir", default="../data/published")
    v.add_argument("--forbid-fixture", action="store_true")
    v.set_defaults(fn=_cmd_verify)

    args = p.parse_args(argv)
    return int(args.fn(args))


if __name__ == "__main__":
    raise SystemExit(main())
