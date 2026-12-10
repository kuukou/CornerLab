#!/usr/bin/env python3
"""Scheduled non-publishing MMA live preflight.

Checks only CornerLab's own public calendar and a locally versioned rights/
capability matrix. Never calls an undocumented ESPN endpoint or a third-party
feed; the check cannot activate public live data.
"""
from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from typing import Any

from live_source_policy import load_catalog, policy_summary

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


def report(now: datetime, events: Any) -> str:
    matches = event_window(events, now.date())
    lines = [
        "## CornerLab Live — automatic source readiness check",
        "",
        f"Checked at: {now.isoformat(timespec='seconds')}",
        "",
        f"CornerLab announced events near today (UTC ±1 day): **{len(matches)}**.",
        "",
    ]
    policy = policy_summary(load_catalog())
    lines += [
        f"Provider candidates reviewed: **{policy['candidates']}**.",
        f"Live providers authorized for publication: **{len(policy['approved_for_live_publication'])}**.",
        "",
        "No ESPN or third-party source was queried by this job.",
    ]
    if not matches:
        lines += [
            "No event in today's guarded calendar window. No external source probe.",
            "",
            "Live remains disabled; this check never modifies the website.",
        ]
    else:
        for event in matches:
            lines.append("- " + event["date"] + " — " + event["name"])
        lines += [
            "",
            "Upcoming event detected. Checking only source eligibility; no approved live feed.",
            "Live stays disabled until explicit access rights, telemetry and identity mapping are verified.",
        ]
    lines += [
        "",
        "**Production feed state: disabled until an authorized/verified provider is provisioned.**",
    ]
    return "\n".join(lines) + "\n"

def main() -> int:
    now = datetime.now(timezone.utc)
    try:
        events = public_calendar()
        relevant = event_window(events, now.date())
    except (ValueError, TypeError, json.JSONDecodeError, urllib.error.URLError) as exc:
        print("Calendar readiness unavailable: " + type(exc).__name__ + ": " + str(exc)[:120], file=sys.stderr)
        return 1
    # No undocumented provider requests; presence of an event does not waive
    # access/republishing rights. The policy loader fails closed.
    _ = relevant
    print(report(now, events))
    return 0


if __name__ == "__main__":
    sys.exit(main())
