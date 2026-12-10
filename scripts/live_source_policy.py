"""Fail-closed provider capability and licensing policy for CornerLab Live.

Provider metadata is documentation, NOT evidence that an event can be polled.
This module does no HTTP calls and never enables public live output.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

CATALOG = Path(__file__).resolve().parents[1] / "data" / "live" / "provider-audit.json"
ALLOWED_ACCESS_TERMS = {
    "existing_guarded_pipeline",
    "restricted",
    "api_documented_usage",
    "account_and_quota",
    "licensed_api",
}
LIVE_CAPABILITIES = {
    "ufc_live_bout_status",
    "ufc_live_round_statistics",
    "ufc_live_clock",
}


def load_catalog(path: Path = CATALOG) -> dict[str, Any]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("Live provider catalog must be an object")
    validate_catalog(data)
    return data


def validate_catalog(data: dict[str, Any]) -> None:
    if data.get("schema_version") != 1:
        raise ValueError("Unknown live provider policy version")
    providers = data.get("provider_candidates")
    if not isinstance(providers, list) or not providers:
        raise ValueError("Missing live provider candidates")
    seen: set[str] = set()
    for provider in providers:
        if not isinstance(provider, dict):
            raise ValueError("Invalid provider entry")
        uid = provider.get("id")
        if not isinstance(uid, str) or not uid or uid in seen:
            raise ValueError("Provider IDs must be unique and nonempty")
        seen.add(uid)
        if not isinstance(provider.get("url"), str) or not provider["url"].startswith("https://"):
            raise ValueError(f"Invalid provider reference URL: {uid}")
        if provider.get("automated_access_terms") not in ALLOWED_ACCESS_TERMS:
            raise ValueError(f"Unknown automated-access status: {uid}")
        documented = provider.get("documented_capabilities")
        unknown = provider.get("not_verified")
        if (not isinstance(documented, list) or not all(isinstance(x, str) for x in documented)
                or not isinstance(unknown, list) or not all(isinstance(x, str) for x in unknown)):
            raise ValueError(f"Invalid capabilities: {uid}")
        if set(documented) & set(unknown):
            raise ValueError(f"Contradictory evidence for provider: {uid}")
        enabled = provider.get("eligible_for_live_publication")
        probed = provider.get("scheduled_external_probe_allowed")
        if not isinstance(enabled, bool) or not isinstance(probed, bool):
            raise ValueError(f"Missing explicit fail-safe flags: {uid}")
        rights = provider.get("republishing_rights_verified")
        if not isinstance(rights, bool):
            raise ValueError(f"Unverified republishing rights: {uid}")
        if provider.get("automated_access_terms") == "restricted" and (enabled or probed):
            raise ValueError(f"Restricted provider cannot be probed or published: {uid}")
        if enabled and (
            not rights
            or not LIVE_CAPABILITIES.intersection(documented)
            or provider.get("automated_access_terms") not in {"licensed_api", "account_and_quota"}
        ):
            raise ValueError(f"Unsafe live publication activation: {uid}")
        if probed and provider.get("automated_access_terms") not in {
            "licensed_api", "account_and_quota", "api_documented_usage"
        }:
            raise ValueError(f"Unsafe scheduled probing: {uid}")
        quota = provider.get("free_daily_requests")
        if quota is not None and (not isinstance(quota, int) or isinstance(quota, bool) or quota < 1):
            raise ValueError(f"Invalid request quota: {uid}")


def policy_summary(catalog: dict[str, Any]) -> dict[str, Any]:
    validate_catalog(catalog)
    providers = catalog["provider_candidates"]
    approved = [p["id"] for p in providers if p["eligible_for_live_publication"]]
    return {
        "candidates": len(providers),
        "approved_for_live_publication": approved,
        "external_probes_authorized": [p["id"] for p in providers if p["scheduled_external_probe_allowed"]],
        "production_mode": "disabled" if not approved else "requires_operational_activation",
    }


if __name__ == "__main__":
    print(json.dumps(policy_summary(load_catalog()), ensure_ascii=False, indent=2))
