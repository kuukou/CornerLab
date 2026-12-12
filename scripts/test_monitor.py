"""Offline contract tests: production monitoring must fail safely and not call network."""
import copy
import datetime as dt
import hashlib
import json
import unittest

from check_production import Monitor, SAFE_PATH, fetch_public, permitted_image_url

NOW = dt.datetime(2026, 12, 8, 21, 0, tzinfo=dt.timezone.utc)
COMMIT = "a" * 40


def blob(data):
    return json.dumps(data, sort_keys=True, separators=(",", ":")).encode("utf-8")


def make_fixture():
    fighters = [{"id": f"{n:016x}", "name": f"Fighter {n}"} for n in range(1, 131)]
    events = [{"id": f"{n:016x}", "name": f"Event {n}"} for n in range(201, 211)]
    details = {
        "/data/fighters/0000000000000001.json": blob({"id": fighters[0]["id"]}),
        "/data/events/00000000000000c9.json": blob({"id": events[0]["id"]}),
    }
    index_f = blob(fighters)
    index_e = blob(events)
    generated = "2026-12-08T18:00:00Z"
    raw_manifest = {
        "schema_version": "1.0.0",
        "generated_at": generated,
        "is_fixture": False,
        "counts": {"fighters": len(fighters), "events": len(events)},
        "files": {
            "fighters/index.json": hashlib.sha256(index_f).hexdigest(),
            "events.json": hashlib.sha256(index_e).hexdigest(),
            "fighters/0000000000000001.json": hashlib.sha256(
                details["/data/fighters/0000000000000001.json"]).hexdigest(),
            "events/00000000000000c9.json": hashlib.sha256(
                details["/data/events/00000000000000c9.json"]).hexdigest(),
        },
    }
    raw_build = {
        "schema_version": 1, "commit_sha": COMMIT, "built_at": "2026-12-08T20:50:00Z",
        "snapshot_generated_at": generated,
        "snapshot_counts": raw_manifest["counts"],
        "photo_count": 490,
    }
    raw_lab = {
        "schema_version": 1,
        "source_generated_at": generated,
        "source_index_sha256": raw_manifest["files"]["fighters/index.json"],
        "is_fixture": False,
        "total_fighters": len(fighters),
        "rows": [{"id": r["id"], "metrics": {}} for r in fighters],
    }
    pages = {
        "/": (
            b'<!doctype html><title>CornerLab</title><div id="root"></div>',
            {"content-type": "text/html", "content-security-policy":
             "default-src 'self'; script-src 'self'; object-src 'none'",
             "x-content-type-options": "nosniff"},
        ),
        "/ops/build.json": (blob(raw_build), {"content-type": "application/json"}),
        "/lab/index.json": (blob(raw_lab), {"content-type": "application/json"}),
        "/data/manifest.json": (blob(raw_manifest), {"content-type": "application/json"}),
        "/data/fighters/index.json": (index_f, {"content-type": "application/json"}),
        "/data/events.json": (index_e, {"content-type": "application/json"}),
        "/api/live/provider-readiness": (
            blob({"schema_version": 1, "provider": "api_sports_mma",
                  "credentials": "server_configured", "verification": "not_tested",
                  "current_ufc_live": "not_verified", "publication": "disabled"}),
            {"content-type": "application/json", "cache-control": "private, no-store"},
        ),
        "/api/live/status": (
            blob({"schema_version": 1, "mode": "disabled",
                  "provider": None, "updated_at": None}),
            {"content-type": "application/json", "cache-control": "private, no-store"},
        ),
    }
    for path, data in details.items():
        pages[path] = (data, {"content-type": "application/json"})
    return pages


def statuses(results):
    return {name: status for name, status, detail in results}


class ProductionMonitorTest(unittest.TestCase):
    def monitor(self, pages, *, expected=COMMIT, commit_date="2026-12-08T17:00:00Z"):
        def fetch(path):
            if path not in pages:
                raise RuntimeError("HTTP 404")
            return pages[path]
        return Monitor(fetch, now=NOW).run(expected_commit=expected, commit_date=commit_date)

    def test_healthy_site_and_signed_snapshot(self):
        states = statuses(self.monitor(make_fixture()))
        self.assertEqual(states["Página e headers"], "PASS")
        self.assertEqual(states["Versão publicada"], "PASS")
        self.assertEqual(states["Snapshot íntegro"], "PASS")
        self.assertEqual(states["Build x dados"], "PASS")
        self.assertEqual(states["Fotos incluídas"], "PASS")
        self.assertEqual(states["Data Lab"], "PASS")
        self.assertEqual(states["Cloudflare API-Sports"], "PASS")
        self.assertEqual(states["Gateway Live"], "PASS")
        self.assertNotIn("FAIL", states.values())

    def test_old_deployed_commit_fails_after_grace(self):
        pages = make_fixture()
        build = json.loads(pages["/ops/build.json"][0])
        build["commit_sha"] = "b" * 40
        pages["/ops/build.json"] = (blob(build), {"content-type": "application/json"})
        self.assertEqual(statuses(self.monitor(pages))["Versão publicada"], "FAIL")

    def test_recent_merge_allows_deploy_grace(self):
        pages = make_fixture()
        build = json.loads(pages["/ops/build.json"][0])
        build["commit_sha"] = "b" * 40
        pages["/ops/build.json"] = (blob(build), {"content-type": "application/json"})
        states = statuses(self.monitor(pages, commit_date="2026-12-08T20:30:00Z"))
        self.assertEqual(states["Versão publicada"], "WARN")
        self.assertNotIn("FAIL", states.values())

    def test_detects_fixture_snapshot(self):
        pages = make_fixture()
        m = json.loads(pages["/data/manifest.json"][0])
        m["is_fixture"] = True
        pages["/data/manifest.json"] = (blob(m), {"content-type": "application/json"})
        self.assertEqual(statuses(self.monitor(pages))["Snapshot publicado"], "FAIL")

    def test_detects_hash_mismatch_and_preserves_read_only(self):
        pages = make_fixture()
        altered = blob([{"id": "0" * 16, "name": "Fake"}] * 130)
        pages["/data/fighters/index.json"] = (altered, {"content-type": "application/json"})
        self.assertEqual(statuses(self.monitor(pages))["Snapshot publicado"], "FAIL")

    def test_rejects_spa_fallback_disguised_as_json(self):
        pages = make_fixture()
        pages["/ops/build.json"] = (b"<html>CornerLab</html>", {"content-type": "text/html"})
        self.assertEqual(statuses(self.monitor(pages))["Identificador do deploy"], "FAIL")

    def test_rejects_missing_security_headers(self):
        pages = make_fixture()
        raw, headers = pages["/"]
        headers = copy.deepcopy(headers)
        headers.pop("content-security-policy")
        pages["/"] = (raw, headers)
        self.assertEqual(statuses(self.monitor(pages))["Página e headers"], "FAIL")

    def test_rejects_build_snapshot_mismatch(self):
        pages = make_fixture()
        build = json.loads(pages["/ops/build.json"][0])
        build["snapshot_counts"]["fighters"] += 10
        pages["/ops/build.json"] = (blob(build), {"content-type": "application/json"})
        self.assertEqual(statuses(self.monitor(pages))["Build x dados"], "FAIL")

    def test_missing_or_stale_lab_index_fails_monitor(self):
        pages = make_fixture()
        pages.pop("/lab/index.json")
        self.assertEqual(statuses(self.monitor(pages))["Data Lab"], "FAIL")

        pages = make_fixture()
        lab = json.loads(pages["/lab/index.json"][0])
        lab["source_index_sha256"] = "f" * 64
        pages["/lab/index.json"] = (blob(lab), {"content-type": "application/json"})
        self.assertEqual(statuses(self.monitor(pages))["Data Lab"], "FAIL")

    def test_duplicate_lab_ids_are_not_silently_accepted(self):
        pages = make_fixture()
        lab = json.loads(pages["/lab/index.json"][0])
        lab["rows"][1]["id"] = lab["rows"][0]["id"]
        pages["/lab/index.json"] = (blob(lab), {"content-type": "application/json"})
        self.assertEqual(statuses(self.monitor(pages))["Data Lab"], "FAIL")

    def test_missing_cloudflare_key_is_a_visible_failure(self):
        pages = make_fixture()
        readiness = json.loads(pages["/api/live/provider-readiness"][0])
        readiness["credentials"] = "not_configured"
        pages["/api/live/provider-readiness"] = (
            blob(readiness), {"content-type": "application/json"})
        states = statuses(self.monitor(pages))
        self.assertEqual(states["Cloudflare API-Sports"], "FAIL")
        self.assertEqual(states["Gateway Live"], "PASS")

    def test_provider_health_does_not_accept_invented_live_coverage(self):
        pages = make_fixture()
        readiness = json.loads(pages["/api/live/provider-readiness"][0])
        readiness["current_ufc_live"] = "verified"
        pages["/api/live/provider-readiness"] = (
            blob(readiness), {"content-type": "application/json"})
        self.assertEqual(statuses(self.monitor(pages))["Cloudflare API-Sports"], "FAIL")

    def test_missing_live_pages_function_fails_even_if_spa_html_responds(self):
        pages = make_fixture()
        pages["/api/live/status"] = (
            b"<html>CornerLab</html>", {"content-type": "text/html"})
        self.assertEqual(statuses(self.monitor(pages))["Gateway Live"], "FAIL")

    def test_live_gateway_requires_provider_and_fresh_timestamp_when_active(self):
        pages = make_fixture()
        pages["/api/live/status"] = (
            blob({"schema_version": 1, "mode": "active",
                  "provider": None, "updated_at": None}),
            {"content-type": "application/json"})
        self.assertEqual(statuses(self.monitor(pages))["Gateway Live"], "FAIL")

    def test_espn_edge_monitor_is_read_only_and_conservative(self):
        pages = make_fixture()
        event = {"id": "75279a6b99f028cc", "name": "UFC 335: Oliveira vs. Lopes",
                 "date": "2026-12-12", "status": "upcoming"}
        pages["/data/events.json"] = (blob([event]), {"content-type": "application/json"})
        now = dt.datetime(2026, 12, 12, 22, 40, tzinfo=dt.timezone.utc)
        report = {"schema_version": 1, "source": "espn_scoreboard",
                  "fetched_at": "2026-12-12T22:39:40Z", "source_updated_at": None,
                  "events": [{"id": "600061401", "name": event["name"],
                              "date": "2026-12-12T22:00:00Z",
                              "bouts": [{"state": "walkouts"}]}]}
        pages["/api/live/espn"] = (blob(report), {"content-type": "application/json"})
        monitor = Monitor(lambda path: pages[path], now=now)
        monitor.check_espn_scoreboard()
        self.assertEqual(statuses(monitor.results)["Placar ESPN"], "PASS")
        self.assertIn("1 confrontos", monitor.results[0][2])

        del pages["/api/live/espn"]
        monitor = Monitor(lambda path: pages[path], now=now)
        monitor.attempt("Placar ESPN", monitor.check_espn_scoreboard)
        self.assertEqual(statuses(monitor.results)["Placar ESPN"], "WARN")

        report["source"] = "official"
        pages["/api/live/espn"] = (blob(report), {"content-type": "application/json"})
        monitor = Monitor(lambda path: pages[path], now=now)
        monitor.attempt("Placar ESPN", monitor.check_espn_scoreboard)
        self.assertEqual(statuses(monitor.results)["Placar ESPN"], "FAIL")

        monitor = Monitor(lambda path: pages[path], now=NOW)
        monitor.attempt("Placar ESPN", monitor.check_espn_scoreboard)
        self.assertEqual(statuses(monitor.results)["Placar ESPN"], "PASS")

    def test_only_allowlisted_cornerlab_paths_and_wikimedia_hosts(self):
        self.assertIsNotNone(SAFE_PATH.fullmatch("/data/fighters/" + "a" * 16 + ".json"))
        self.assertIsNone(SAFE_PATH.fullmatch("/data/../../.env"))
        self.assertIsNotNone(SAFE_PATH.fullmatch("/lab/index.json"))
        self.assertIsNotNone(SAFE_PATH.fullmatch("/api/live/provider-readiness"))
        self.assertIsNotNone(SAFE_PATH.fullmatch("/api/live/status"))
        self.assertIsNotNone(SAFE_PATH.fullmatch("/api/live/espn"))
        with self.assertRaises(ValueError):
            fetch_public("/admin/secret")
        self.assertTrue(permitted_image_url("https://thumb.wikimedia.org/commons/foo.jpg"))
        self.assertFalse(permitted_image_url("https://evil.example.com/not-a-photo.jpg"))
        self.assertFalse(permitted_image_url("http://thumb.wikimedia.org/not-secure.jpg"))


if __name__ == "__main__":
    unittest.main()
