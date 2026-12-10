import io
import json
import unittest
from contextlib import redirect_stdout, redirect_stderr
from datetime import date
from unittest.mock import patch

from api_sports_mma_lab import inspect, main, probe_once, free_plan_date_allowed, OFFLINE_FIXTURE


class ApiSportsMmaLabTests(unittest.TestCase):
    def setUp(self):
        self.fixture = json.loads(OFFLINE_FIXTURE.read_text(encoding="utf-8"))

    def test_offline_fixture_has_no_ufc_stats_or_permission_claims(self):
        report = inspect(self.fixture)
        self.assertEqual(report["states"], {"FT": 1, "LIVE": 1, "NS": 1, "PF": 1})
        self.assertEqual(report["in_progress_or_pre_fight_rows"], 2)
        self.assertFalse(report["live_round_statistics_verified"])
        self.assertFalse(report["rights_to_publish_verified"])
        self.assertFalse(report["production_live_enabled"])
        self.assertFalse(report["cornerlab_id_mapping_verified"])
        self.assertNotIn("response", report)
        self.assertNotIn("101", json.dumps(report))

    def test_bad_envelopes_and_vendor_errors_fail_closed(self):
        for bad in ([], {}, {"response": None}, {"response": [] ,"errors": {"token": "invalid"}}):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                inspect(bad)
        payload = {"response": [{"id": 1, "status": "FT"}, {"id": 1, "status": "NS"}]}
        with self.assertRaisesRegex(ValueError, "duplicate_fight_id"):
            inspect(payload)
        with self.assertRaises(ValueError):
            inspect({"response": [{"id": i + 1} for i in range(201)]})

    def test_provider_error_category_never_exposes_vendor_message(self):
        private_message = "private-account-identifier-and-token"
        with redirect_stderr(io.StringIO()) as stderr:
            with patch("api_sports_mma_lab.OFFLINE_FIXTURE") as fixture:
                fixture.read_text.return_value = json.dumps({
                    "errors": {"token": private_message}, "response": [],
                })
                self.assertEqual(main([]), 1)
        self.assertIn("provider_rejected_api_key", stderr.getvalue())
        self.assertNotIn(private_message, stderr.getvalue())

    def test_approved_vendor_error_fields_produce_safe_reason(self):
        examples = {
            "token": "provider_rejected_api_key",
            "requests": "provider_rejected_request_quota",
            "parameters": "provider_rejected_parameters",
            "plan": "provider_rejected_plan",
        }
        for field, expected in examples.items():
            with self.subTest(field=field):
                with self.assertRaisesRegex(ValueError, expected):
                    inspect({"errors": {field: "DO-NOT-LOG-PRIVATE-VALUE"}, "response": []})
        for untrusted in ({"private-account-id": "secret"}, {"token": "secret", "plan": "other"}):
            with self.assertRaisesRegex(ValueError, "provider_reported_errors") as caught:
                inspect({"errors": untrusted, "response": []})
            self.assertNotIn("secret", str(caught.exception))
            self.assertNotIn("private-account-id", str(caught.exception))

    def test_unknown_values_are_not_assumed_to_be_live(self):
        report = inspect({"response": [
            {"id": 4, "status": "unrecognized"},
            {"id": 5, "status": {"long": "Finished"}},
            {"id": "6", "status": "LIVE"},
            {"id": 7, "status": "EOR"},
        ]})
        self.assertEqual(report["malformed_rows"], 1)
        self.assertEqual(report["unknown_status_rows"], 2)
        self.assertEqual(report["states"], {"EOR": 1})

    def test_default_cli_is_offline_and_makes_no_http_calls(self):
        with patch("api_sports_mma_lab.urllib.request.build_opener", side_effect=AssertionError("network")):
            with redirect_stdout(io.StringIO()) as stdout:
                self.assertEqual(main([]), 0)
        self.assertIn("diagnostic_only", stdout.getvalue())

    def test_private_request_has_only_documented_api_key_header(self):
        """Never let Python's implicit User-Agent reintroduce rejected headers."""
        from unittest.mock import MagicMock
        from api_sports_mma_lab import BASE
        key = "offline-fake-key-1234"
        payload = json.dumps({"response": [], "errors": []}).encode("utf-8")
        response = MagicMock()
        response.status = 200
        response.headers = {"Content-Type": "application/json"}
        response.read.return_value = payload
        opener = MagicMock()
        opener.open.return_value.__enter__.return_value = response
        with patch("api_sports_mma_lab.urllib.request.build_opener", return_value=opener):
            report = probe_once(date(2026, 12, 12), key, acknowledge=True, approved=True)
        self.assertEqual(report["valid_unique_provider_fight_ids"], 0)
        request = opener.open.call_args.args[0]
        self.assertEqual(request.get_method(), "GET")
        self.assertEqual(request.full_url,
                         BASE + "?date=2026-12-12&timezone=UTC")
        self.assertEqual(request.header_items(), [("X-apisports-key", key)])
        self.assertEqual(opener.addheaders, [])
        self.assertNotIn("User-agent", dict(request.header_items()))
        self.assertNotIn("Accept", dict(request.header_items()))

    def test_probe_is_rejected_without_both_explicit_approvals_or_secret(self):
        with patch("api_sports_mma_lab.urllib.request.build_opener", side_effect=AssertionError("network")):
            for acknowledge, approved in ((False, False), (True, False), (False, True)):
                with self.assertRaises(PermissionError):
                    probe_once(date(2026, 12, 12), "not-a-real-secret-abc",
                               acknowledge=acknowledge, approved=approved)
            with self.assertRaises(ValueError):
                probe_once(date(2026, 12, 12), "", acknowledge=True, approved=True)

    def test_probe_never_logs_api_key_or_raw_payload_on_failure(self):
        key = "this-test-key-must-never-appear"
        with patch("api_sports_mma_lab.urllib.request.build_opener", side_effect=OSError(key)):
            with redirect_stderr(io.StringIO()) as stderr:
                with patch.dict("os.environ", {"APISPORTS_MMA_KEY": key}):
                    self.assertEqual(main([
                        "--probe-once", "--date", "2026-12-12",
                        "--acknowledge-provider-terms",
                        "--authorize-one-private-request",
                    ]), 1)
        self.assertNotIn(key, stderr.getvalue())
        self.assertIn("failed safely", stderr.getvalue())

    def test_observed_free_window_boundaries_and_year_rollover(self):
        self.assertTrue(free_plan_date_allowed(date(2026, 12, 9), today=date(2026, 12, 10)))
        self.assertTrue(free_plan_date_allowed(date(2026, 12, 10), today=date(2026, 12, 10)))
        self.assertTrue(free_plan_date_allowed(date(2026, 12, 11), today=date(2026, 12, 10)))
        self.assertFalse(free_plan_date_allowed(date(2026, 12, 12), today=date(2026, 12, 10)))
        self.assertFalse(free_plan_date_allowed(date(2026, 12, 8), today=date(2026, 12, 10)))
        self.assertTrue(free_plan_date_allowed(date(2027, 1, 1), today=date(2026, 12, 31)))
        self.assertFalse(free_plan_date_allowed(date(2027, 1, 2), today=date(2026, 12, 31)))

    def test_free_window_preflight_skips_blocked_dates_without_network_or_secret(self):
        with patch("api_sports_mma_lab.datetime") as clock:
            clock.now.return_value.date.return_value = date(2026, 12, 10)
            with patch("api_sports_mma_lab.urllib.request.build_opener",
                       side_effect=AssertionError("never call provider")):
                with redirect_stdout(io.StringIO()) as output:
                    code = main([
                        "--probe-once", "--free-window-preflight", "--date", "2026-12-12",
                        "--acknowledge-provider-terms", "--authorize-one-private-request",
                    ])
        self.assertEqual(code, 0)
        report = json.loads(output.getvalue())
        self.assertFalse(report["provider_request_sent"])
        self.assertEqual(report["reason"], "outside_observed_free_plan_date_window")
        self.assertFalse(report["production_live_enabled"])

    def test_invalid_date_blocks_network(self):
        with patch("api_sports_mma_lab.urllib.request.build_opener", side_effect=AssertionError("network")):
            with redirect_stderr(io.StringIO()):
                self.assertEqual(main(["--probe-once", "--date", "2026-13-99"]), 1)


if __name__ == "__main__":
    unittest.main()
