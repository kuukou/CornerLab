import unittest

from probe_espn import inspect_scoreboard


def fixture():
    return {"events": [
        {"id": "600061401", "status": {"type": {"state": "pre"}}, "competitions": [
            {"id": "401913649", "competitors": [
                {"id": "2504169", "athlete": {"displayName": "Charles Oliveira"}},
                {"id": "1234567", "athlete": {"displayName": "Other"}},
            ], "status": {"type": {"state": "pre"}, "period": 0, "displayClock": "-"}}
        ]}
    ]}


class EspnSourceProbeTest(unittest.TestCase):
    def test_scheduled_does_not_claim_live(self):
        report = inspect_scoreboard(fixture())
        self.assertEqual(report["events"], 1)
        self.assertEqual(report["bouts"], 1)
        self.assertEqual(report["bout_states"], {"pre": 1})
        self.assertEqual(report["bouts_with_live_clock_field"], 0)
        self.assertEqual(report["bouts_with_competitor_statistics"], 0)

    def test_malformed_or_duplicate_competitions_fail_closed(self):
        self.assertRaises(ValueError, inspect_scoreboard, {"events": "wrong"})
        sample = fixture()
        sample["events"][0]["competitions"].append(dict(sample["events"][0]["competitions"][0]))
        self.assertRaises(ValueError, inspect_scoreboard, sample)

    def test_in_progress_counts_just_observed_fields(self):
        sample = fixture()
        fight = sample["events"][0]["competitions"][0]
        fight["status"] = {"type": {"state": "in"}, "period": 2, "displayClock": "3:24"}
        fight["competitors"][0]["statistics"] = [{"name": "SIG. STRIKES", "value": 23}]
        report = inspect_scoreboard(sample)
        self.assertEqual(report["bout_states"], {"in": 1})
        self.assertEqual(report["bouts_with_round_field"], 1)
        self.assertEqual(report["bouts_with_live_clock_field"], 1)
        self.assertEqual(report["bouts_with_competitor_statistics"], 1)


if __name__ == "__main__":
    unittest.main()
