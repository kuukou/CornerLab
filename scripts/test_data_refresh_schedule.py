"""Offline guard: data refresh remains on free, predictable UTC schedules."""

from pathlib import Path
import re
import unittest


WORKFLOW = Path(__file__).resolve().parents[1] / ".github/workflows/data-refresh.yml"


class RefreshScheduleTests(unittest.TestCase):
    def test_free_schedule_and_no_oversampling(self):
        text = WORKFLOW.read_text(encoding="utf-8")
        schedules = re.findall(r'^\s+- cron: "([^"]+)"', text, flags=re.MULTILINE)
        self.assertEqual(
            schedules,
            ["17 9,21 * * 2,3,4", "17 3,9,15,21 * * 5,6,0,1"],
        )
        weekdays = [set(int(day) for day in line.split()[4].split(",")) for line in schedules]
        self.assertEqual(weekdays[0] | weekdays[1], set(range(7)))
        self.assertFalse(weekdays[0] & weekdays[1])
        self.assertIn("MIRROR_REPO: https://github.com/Greco1899/scrape_ufc_stats.git", text)
        self.assertIn("cornerlab_pipeline.cli verify", text)
        self.assertIn("CLOUDFLARE_DEPLOY_HOOK", text)


if __name__ == "__main__":
    unittest.main()
