import unittest
from datetime import date, datetime, timezone

from live_auto_preflight import event_window, report


class LiveAutoPreflightTest(unittest.TestCase):
    def test_only_upcoming_in_date_window(self):
        events = [
            {"id": "a" * 16, "name": "UFC this weekend", "status": "upcoming", "date": "2026-12-12"},
            {"id": "b" * 16, "name": "Last show", "status": "completed", "date": "2026-12-12"},
            {"id": "c" * 16, "name": "Other month", "status": "upcoming", "date": "2027-01-03"},
            {"id": "d" * 16, "name": "Invalid date", "status": "upcoming", "date": "2026-99-99"},
        ]
        self.assertEqual(len(event_window(events, date(2026, 12, 13))), 1)
        self.assertEqual(event_window(events, date(2026, 12, 9)), [])

    def test_missing_or_oversized_calendar_fails_safely(self):
        with self.assertRaises(ValueError):
            event_window(None, date(2026, 12, 9))
        with self.assertRaises(ValueError):
            event_window([{}] * 2001, date(2026, 12, 9))

    def test_no_event_never_promises_live(self):
        output = report(datetime(2026, 12, 9, tzinfo=timezone.utc), [])
        self.assertIn("No external source probe", output)
        self.assertIn("Live remains disabled", output)

    def test_one_event_without_source_never_claims_stats(self):
        output = report(datetime(2026, 12, 12, tzinfo=timezone.utc),
            [{"id": "a" * 16, "name": "UFC", "date": "2026-12-12", "status": "upcoming"}])
        self.assertIn("no approved live feed", output)
        self.assertIn("Live stays disabled", output)
        self.assertIn("No ESPN or third-party source was queried", output)


if __name__ == "__main__":
    unittest.main()


