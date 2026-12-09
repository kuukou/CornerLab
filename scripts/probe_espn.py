#!/usr/bin/env python3
"""One-shot, read-only ESPN UFC scoreboard capability probe.

This is NOT a live data source or a license to redistribute ESPN content.
No credentials, retries, polling, deployment, account data or writes.
"""
from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from typing import Any

ENDPOINT = "https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard"
MAX_BYTES = 1_500_000
VALID_STATES = {"pre", "in", "post"}


def state_of(obj: Any) -> str:
    if not isinstance(obj, dict):
        return "unknown"
    state = obj.get("status", {}).get("type", {}).get("state")
    return state if state in VALID_STATES else "unknown"


def inspect_scoreboard(payload: Any) -> dict[str, Any]:
    if not isinstance(payload, dict) or not isinstance(payload.get("events"), list):
        raise ValueError("ESPN scoreboard missing events array")
    counts: Counter[str] = Counter()
    event_counts: Counter[str] = Counter()
    bouts = 0
    competitors = 0
    with_round = 0
    with_clock = 0
    with_statistics = 0
    competition_ids: set[str] = set()
    event_ids: set[str] = set()
    for event in payload["events"][:100]:
        if not isinstance(event, dict) or not isinstance(event.get("competitions"), list):
            raise ValueError("Event without competitions array")
        eid = event.get("id")
        if not isinstance(eid, str) or not eid.isdecimal() or eid in event_ids:
            raise ValueError("Invalid or duplicate ESPN event ID")
        event_ids.add(eid)
        event_counts[state_of(event)] += 1
        for fight in event["competitions"][:50]:
            if not isinstance(fight, dict):
                raise ValueError("Competition is not an object")
            cid = fight.get("id")
            if not isinstance(cid, str) or not cid.isdecimal() or cid in competition_ids:
                raise ValueError("Invalid or duplicate competition ID")
            competition_ids.add(cid)
            bouts += 1
            counts[state_of(fight)] += 1
            entries = fight.get("competitors", [])
            if not isinstance(entries, list):
                raise ValueError("Malformed competitors")
            competitors += len(entries)
            status = fight.get("status", {})
            if isinstance(status, dict):
                if isinstance(status.get("period"), int) and status["period"] > 0:
                    with_round += 1
                clock = status.get("displayClock")
                if isinstance(clock, str) and clock not in ("", "-", "0:00", "0.0"):
                    with_clock += 1
            if any(isinstance(x, dict) and bool(x.get("statistics")) for x in entries):
                with_statistics += 1
    return {
        "events": len(event_ids),
        "event_states": dict(sorted(event_counts.items())),
        "bouts": bouts,
        "bout_states": dict(sorted(counts.items())),
        "competitors": competitors,
        "bouts_with_round_field": with_round,
        "bouts_with_live_clock_field": with_clock,
        "bouts_with_competitor_statistics": with_statistics,
        "note": "Availability of a field today does not establish real-time update frequency, completeness or redistribution rights.",
    }


def fetch_once() -> Any:
    request = urllib.request.Request(ENDPOINT, headers={
        "Accept": "application/json",
        "User-Agent": "CornerLab-Source-Compatibility-Probe/1.0",
    })
    with urllib.request.urlopen(request, timeout=12) as response:
        content_type = response.headers.get("Content-Type", "")
        if "application/json" not in content_type:
            raise ValueError("Unexpected content type")
        body = response.read(MAX_BYTES + 1)
        if len(body) > MAX_BYTES:
            raise ValueError("Oversized response")
        return json.loads(body)


def report() -> str:
    findings = inspect_scoreboard(fetch_once())
    lines = [
        "## ESPN UFC scoreboard — manual source compatibility probe",
        "",
        f"Collected (UTC): {datetime.now(timezone.utc).isoformat(timespec='seconds')}",
        "",
        "This does not enable CornerLab Live; the public live feed remains disabled.",
        "",
        "| Check | Result |",
        "| --- | --- |",
    ]
    for k, v in findings.items():
        lines.append(f"| {k.replace('_', ' ')} | {json.dumps(v, ensure_ascii=False)} |")
    lines += [
        "",
        "**Caveats:** Single HTTP request. No automatic retries, no streaming, no publishing ESPN data to the application. "
        "Scheduled events usually carry no round/clock/statistics data; compare again during a real event before "
        "claiming any live capability. ESPN endpoint is unofficial/undocumented for third-party products.",
    ]
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    try:
        print(report())
    except (ValueError, TypeError, KeyError, urllib.error.URLError, json.JSONDecodeError) as exc:
        print(f"ESPN probe unavailable or incompatible: {type(exc).__name__}: {str(exc)[:180]}", file=sys.stderr)
        sys.exit(1)
