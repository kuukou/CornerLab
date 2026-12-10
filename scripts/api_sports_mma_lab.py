#!/usr/bin/env python3
"""API-Sports MMA compatibility lab, NEVER a production/live publisher.

Default execution is offline with a synthetic fixture. A SINGLE explicitly
authorized manual diagnostic request can be enabled by flags plus a backend-only
secret. No fight names/IDs, raw payload or credentials are logged/stored.

Provider terms do NOT grant UFC data publication rights. Never write /live/*.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

BASE = "https://v1.mma.api-sports.io/fights"
MAX_BYTES = 1_000_000
MAX_RECORDS = 200
KEY_ENV = "APISPORTS_MMA_KEY"
ALLOWED_STATUS = {"NS", "IN", "PF", "LIVE", "EOR", "FT", "WO", "CANC", "PST"}
LIVE_STATUS = {"IN", "PF", "LIVE", "EOR", "WO"}
OFFLINE_FIXTURE = Path(__file__).resolve().parent / "fixtures" / "api_sports_mma_sample.json"


def _status(value: Any) -> str | None:
    if isinstance(value, dict):
        value = value.get("short")
    return value if isinstance(value, str) and value in ALLOWED_STATUS else None


def inspect(payload: Any) -> dict[str, Any]:
    """Contract check only: unknown statuses are not coerced to finished/live.

    Provider fight examples may evolve. We intentionally do NOT map fighter IDs,
    infer winners, claim round statistics or publish raw data.
    """
    if not isinstance(payload, dict) or not isinstance(payload.get("response"), list):
        raise ValueError("API-Sports envelope missing response array")
    if len(payload["response"]) > MAX_RECORDS:
        raise ValueError("Provider response exceeds guarded inspection size")
    if payload.get("errors") not in ({}, [], None):
        raise ValueError("Provider returned errors; cannot trust this sample")
    statuses: Counter[str] = Counter()
    valid_ids: set[int] = set()
    unknown_status = 0
    malformed = 0
    for item in payload["response"]:
        if not isinstance(item, dict):
            malformed += 1
            continue
        fight_id = item.get("id")
        if isinstance(fight_id, bool) or not isinstance(fight_id, int) or fight_id <= 0:
            malformed += 1
            continue
        if fight_id in valid_ids:
            raise ValueError("Duplicate provider fight ID")
        valid_ids.add(fight_id)
        status = _status(item.get("status"))
        if status is None:
            unknown_status += 1
        else:
            statuses[status] += 1
    return {
        "mode": "diagnostic_only",
        "provider": "api_sports_mma",
        "total_response_rows": len(payload["response"]),
        "valid_unique_provider_fight_ids": len(valid_ids),
        "malformed_rows": malformed,
        "unknown_status_rows": unknown_status,
        "states": dict(sorted(statuses.items())),
        "in_progress_or_pre_fight_rows": sum(statuses[k] for k in LIVE_STATUS),
        "live_round_statistics_verified": False,
        "cornerlab_id_mapping_verified": False,
        "ufc_scope_verified": False,
        "rights_to_publish_verified": False,
        "production_live_enabled": False,
    }


def probe_once(day: date, key: str, *, acknowledge: bool, approved: bool) -> dict[str, Any]:
    """At most ONE GET per invocation; no redirects to arbitrary API hosts.

    Network only after explicit per-run approval; no retries and no raw logs.
    """
    if not (acknowledge and approved):
        raise PermissionError("Explicit user authorization and terms acknowledgement required")
    if not isinstance(key, str) or len(key.strip()) < 12:
        raise ValueError("Missing private provider API key")
    query = urllib.parse.urlencode({"date": day.isoformat(), "timezone": "UTC"})
    url = BASE + "?" + query
    request = urllib.request.Request(url, headers={
        "Accept": "application/json",
        "x-apisports-key": key.strip(),
        "User-Agent": "CornerLab-Live-Private-Diagnostics/1.0",
    }, method="GET")
    # Disallow HTTP 30x requests to additional hosts (including key forwarding).
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, request, fp, code, msg, headers, newurl):
            return None

    opener = urllib.request.build_opener(NoRedirect)
    with opener.open(request, timeout=12) as response:
        if response.status != 200:
            raise ValueError("Provider returned non-200")
        if "json" not in response.headers.get("Content-Type", "").lower():
            raise ValueError("Provider returned non-JSON")
        remaining = response.headers.get("x-ratelimit-requests-remaining")
        if remaining is not None and (not remaining.isdigit() or int(remaining) < 0):
            raise ValueError("Invalid quota header")
        raw = response.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES:
            raise ValueError("Provider response too large")
        result = inspect(json.loads(raw))
        # Do not expose original response, provider IDs, identities or credentials.
        result["quota_remaining_reported"] = int(remaining) if remaining else None
        result["observed_at_utc"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
        return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Offline API-Sports MMA lab; diagnostic probe is manual only")
    parser.add_argument("--fixture", type=Path, default=OFFLINE_FIXTURE)
    parser.add_argument("--probe-once", action="store_true")
    parser.add_argument("--date", default=None, help="YYYY-MM-DD; required only with --probe-once")
    parser.add_argument("--acknowledge-provider-terms", action="store_true")
    parser.add_argument("--authorize-one-private-request", action="store_true")
    args = parser.parse_args(argv)
    try:
        if args.probe_once:
            if not args.date or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.date):
                raise ValueError("Valid ISO date required")
            day = date.fromisoformat(args.date)
            result = probe_once(day, os.environ.get(KEY_ENV, ""),
                                acknowledge=args.acknowledge_provider_terms,
                                approved=args.authorize_one_private_request)
        else:
            result = inspect(json.loads(args.fixture.read_text(encoding="utf-8")))
        print(json.dumps(result, ensure_ascii=False, indent=2, sort_keys=True))
        return 0
    except (OSError, ValueError, TypeError, PermissionError, urllib.error.URLError,
            json.JSONDecodeError) as exc:
        # Exception strings from HTTP libraries may contain URL, but never secret header.
        print("API-Sports diagnostic failed safely: " + type(exc).__name__, file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
