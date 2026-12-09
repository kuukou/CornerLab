#!/usr/bin/env python3
"""Scheduled non-publishing MMA live preflight.

Checks CornerLab's own public calendar; runs a single ESPN diagnostic request
only on event days, never fetches ESPN data continuously or republishes it.
The probe cannot activate the production live feed.
"""
from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from typing import Any

from probe_espn import inspect_scoreboard, fetch_once

CALENDAR = "https://cornerlab-9op.pages.dev/data/events.json"
MAX_BYTES = 1_000_000


def event_window(events: Any, today: date) -> list[dict[str, str]]:
    if not isinstance(events, list) or len(events) > 2000:
        raise ValueError("Invalid or oversized CornerLab calendar")
    relevant: list[dict[str, str]] = []
    for raw in events:
        if not isinstance(raw, dict) or raw.get("status") != "upcoming":
            continue
        when = raw.get("date")
        name = raw.get("name")
        uid = raw.get("id")
        if not isinstance(when, str) or not isinstance(name, str) or not isinstance(uid, str):
            continue
        try:
            scheduled = date.fromisoformat(when)
        except ValueError:
            continue
        # Local US events can cross midnight UTC. Allow the day before/after.
        if abs((scheduled - today).days) <= 1:
            relevant.append({"id": uid[:16], "date": when, "name": name[:100]})
    return relevant[:5]


def public_calendar() -> Any:
    req = urllib.request.Request(CALENDAR, headers={"Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=12) as response:
        if "json" not in response.headers.get("Content-Type", "").lower():
            raise ValueError("Calendar returned non-JSON")
        raw = response.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES:
            raise ValueError("Calendar too large")
        return json.loads(raw)


def report(now: datetime, events: Any, sample: Any | None) -> str:
    matches = event_window(events, now.date())
    lines = [
        "## CornerLab Live — automatic source readiness check",
        "",
        f"Checked at: {now.isoformat(timespec='seconds')}",
        "",
        f"CornerLab announced events near today (UTC ±1 day): **{len(matches)}**.",
        "",
    ]
    if not matches:
        lines += [
            "No event in today's guarded calendar window. Source request skipped.",
            "",
            "Live remains disabled. This check never modifies the website.",
        ]
        return "\n".join(lines) + "\n"
    for event in matches:
        lines.append("- " + event["date"] + " — " + event["name"])
    lines += [
        "",
        "One ESPN API capability probe only; no content stored, resold or deployed.",
        "",
    ]
    if sample is None:
        lines.append("Source unavailable; manual investigation needed. Live remains disabled.")
    else:
        result = inspect_scoreboard(sample)
        lines += [
            f"ESPN events observed: **{result['events']}**.",
            f"ESPN fights marked in progress: **{result['bout_states'].get('in', 0)}**.",
            f"Fights with a clock field: **{result['bouts_with_live_clock_field']}**.",
            f"Fights with statistics: **{result['bouts_with_competitor_statistics']}**.",
            "",
            "**Not proof of live freshness or legal permission to publish these observations.**",
        ]
    lines += ["", "**Production feed state: disabled until authorized/verified provider is provisioned.**"]
    return "\n".join(lines) + "\n"


def main() -> int:
    now = datetime.now(timezone.utc)
    try:
        events = public_calendar()
        relevant = event_window(events, now.date())
    except (ValueError, TypeError, json.JSONDecodeError, urllib.error.URLError) as exc:
        print("Calendar readiness unavailable: " + type(exc).__name__ + ": " + str(exc)[:120], file=sys.stderr)
        return 1
    sample = None
    if relevant:
        try:
            sample = fetch_once()
        except (ValueError, TypeError, json.JSONDecodeError, urllib.error.URLError) as exc:
            print("Source diagnostic unavailable (nonfatal): " + type(exc).__name__, file=sys.stderr)
    print(report(now, events, sample))
    return 0


if __name__ == "__main__":
    sys.exit(main())
