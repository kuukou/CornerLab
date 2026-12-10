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
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

BASE = "https://v1.mma.api-sports.io/fights"
MAX_BYTES = 1_000_000
MAX_RECORDS = 200
KEY_ENV = "APISPORTS_MMA_KEY"
ALLOWED_STATUS = {"NS", "IN", "PF", "LIVE", "EOR", "FT", "WO", "CANC", "PST"}
LIVE_STATUS = {"IN", "PF", "LIVE", "EOR", "WO"}
OFFLINE_FIXTURE = Path(__file__).resolve().parent / "fixtures" / "api_sports_mma_sample.json"


class ProviderDiagnosticError(ValueError):
    """Safe, fixed-category failure; never format provider response or secrets."""

    def __init__(self, category: str):
        super().__init__(category)
        self.category = category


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
        raise ProviderDiagnosticError("invalid_response_envelope")
    if len(payload["response"]) > MAX_RECORDS:
        raise ProviderDiagnosticError("oversized_record_count")
    errors = payload.get("errors")
    if errors not in ({}, [], None):
        # Never log provider-controlled text or metadata. Recognize ONLY exact
        # known error-field names; arbitrary keys/values could contain secrets.
        if isinstance(errors, dict) and len(errors) == 1:
            category = next(iter(errors))
            if category == "token":
                raise ProviderDiagnosticError("provider_rejected_api_key")
            if category == "requests":
                raise ProviderDiagnosticError("provider_rejected_request_quota")
            if category == "parameters":
                raise ProviderDiagnosticError("provider_rejected_parameters")
            if category == "plan":
                raise ProviderDiagnosticError("provider_rejected_plan")
        raise ProviderDiagnosticError("provider_reported_errors")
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
            raise ProviderDiagnosticError("duplicate_fight_id")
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


def free_plan_date_allowed(day: date, *, today: date | None = None) -> bool:
    """Conservative preflight from provider observation on 2026-12-10.

    Free access was limited to yesterday/today/tomorrow. This may change:
    the provider remains authoritative and may reject even an eligible date.
    """
    utc_today = today if today is not None else datetime.now(timezone.utc).date()
    return utc_today - timedelta(days=1) <= day <= utc_today + timedelta(days=1)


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
    # API-Sports MMA explicitly allows the x-apisports-key application header
    # only. Additional Accept/User-Agent headers can cause provider errors.
    request = urllib.request.Request(url, headers={
        "x-apisports-key": key.strip(),
    }, method="GET")
    # Disallow HTTP 30x requests to additional hosts (including key forwarding).
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, request, fp, code, msg, headers, newurl):
            return None

    opener = urllib.request.build_opener(NoRedirect)
    # urllib's opener otherwise adds a Python-urllib User-Agent itself.
    opener.addheaders = []
    with opener.open(request, timeout=12) as response:
        if response.status != 200:
            raise ProviderDiagnosticError("unexpected_http_status")
        if "json" not in response.headers.get("Content-Type", "").lower():
            raise ProviderDiagnosticError("unexpected_content_type")
        remaining = response.headers.get("x-ratelimit-requests-remaining")
        if remaining is not None and (not remaining.isdigit() or int(remaining) < 0):
            raise ProviderDiagnosticError("invalid_quota_header")
        raw = response.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES:
            raise ProviderDiagnosticError("oversized_response_bytes")
        result = inspect(json.loads(raw))
        # Do not expose original response, provider IDs, identities or credentials.
        result["quota_remaining_reported"] = int(remaining) if remaining else None
        result["observed_at_utc"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
        return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Offline API-Sports MMA lab; diagnostic probe is manual only")
    parser.add_argument("--fixture", type=Path, default=OFFLINE_FIXTURE)
    parser.add_argument("--probe-once", action="store_true")
    parser.add_argument("--free-window-preflight", action="store_true", help="Skip dates outside observed Free window without any network request")
    parser.add_argument("--date", default=None, help="YYYY-MM-DD; required only with --probe-once")
    parser.add_argument("--acknowledge-provider-terms", action="store_true")
    parser.add_argument("--authorize-one-private-request", action="store_true")
    args = parser.parse_args(argv)
    try:
        if args.probe_once:
            if not args.date or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.date):
                raise ValueError("Valid ISO date required")
            day = date.fromisoformat(args.date)
            if args.free_window_preflight and not free_plan_date_allowed(day):
                # Informative, nonfailure result: no HTTP call, no quota spent.
                print(json.dumps({
                    "mode": "diagnostic_skipped",
                    "reason": "outside_observed_free_plan_date_window",
                    "date_utc": day.isoformat(),
                    "provider_request_sent": False,
                    "production_live_enabled": False,
                }, sort_keys=True))
                return 0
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
        category = exc.category if isinstance(exc, ProviderDiagnosticError) else type(exc).__name__
        print("API-Sports diagnostic failed safely: " + category, file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
