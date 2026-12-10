"""Offline contract checks for the historical Fight IQ evaluation.

Fixtures are invented, isolated in memory and NEVER published as research results.
"""
from __future__ import annotations

import sqlite3
import unittest

from fight_iq_discrimination import (
    FEATURE_KEYS, apply_symmetric_slope, distribution_summary, fit_logistic,
    fit_symmetric_slope, fitted_probability,
    pre_fight_features, select_symmetric_index_candidate, select_validated_candidate,
)

from fight_iq_backtest import (
    FighterHistory, candidates_from_db, cluster_bootstrap_brier_delta,
    elo_expected, evaluate, fit_platt, metric_summary,
    opposition_adjusted_score, score_before,
)


def fixture_db() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.executescript("""
        create table events(id text primary key, date text not null);
        create table bouts(
            id text primary key, event_id text, a_id text, b_id text,
            winner_id text, outcome text, duration_s integer, end_round integer
        );
        create table round_stats(
            bout_id text, fighter_id text, round integer,
            sig_l integer, sig_a integer, td_l integer, td_a integer, sub_att integer
        );
    """)
    return con


def bout(con, i: int, when: str, a: str = "aaaaaaaaaaaaaaaa",
         b: str = "bbbbbbbbbbbbbbbb", winner: str | None = None):
    winner = winner or a
    event = f"event{i}"
    bid = f"fight{i}"
    con.execute("insert into events values (?, ?)", (event, when))
    # DB side A deliberately always winner, unlike evaluation's sorted orientation.
    con.execute("insert into bouts values (?, ?, ?, ?, ?, 'win', 900, 3)",
                (bid, event, winner, b if winner == a else a, winner))
    for fid, sig in [(a, 35), (b, 25)]:
        for rnd in range(1, 4):
            con.execute("insert into round_stats values (?, ?, ?, ?, ?, ?, ?, ?)",
                        (bid, fid, rnd, sig, sig + 20, 1, 2, 1))


class TemporalBacktestTest(unittest.TestCase):
    def test_no_career_sample_means_no_guess(self):
        a, b = FighterHistory(), FighterHistory()
        self.assertIsNone(score_before(a, b))
        self.assertIsNone(a.recent_rate())

    def test_win_ratio_uses_only_decisive_last_five(self):
        a = FighterHistory()
        for result in ("win", "win", "loss", "win", "win"):
            a.add(result, None, None, None)
        self.assertEqual(a.recent_rate(), .8)
        a.add("nc", None, None, None)
        self.assertIsNone(a.recent_rate())

    def test_only_earlier_dates_and_no_same_day_leakage(self):
        con = fixture_db()
        try:
            # First 5 days must be used ONLY to build history.
            for i in range(1, 6):
                bout(con, i, f"2022-01-{i:02d}")
            # Two fights on the same day must see identical history.
            bout(con, 6, "2023-02-15")
            bout(con, 7, "2023-02-15")
            items, counts = candidates_from_db(con)
            self.assertEqual(counts["historical_bouts"], 7)
            self.assertEqual(len(items), 2)
            self.assertEqual(items[0]["score"], items[1]["score"])
            self.assertEqual(items[0]["won"], 1)
            self.assertEqual(items[1]["won"], 1)
        finally:
            con.close()

    def test_future_outcomes_do_not_change_prior_predictions(self):
        con = fixture_db()
        try:
            for i in range(1, 7):
                bout(con, i, f"2022-01-{i:02d}")
            before, _ = candidates_from_db(con)
            # An additional fight in the FUTURE cannot change prior score.
            bout(con, 7, "2025-01-10", winner="bbbbbbbbbbbbbbbb")
            after, _ = candidates_from_db(con)
            self.assertEqual(before, [r for r in after if r["date"] < "2025-01-10"])
        finally:
            con.close()

    def test_incomplete_stats_remain_missing_not_zero(self):
        con = fixture_db()
        try:
            for i in range(1, 7):
                bout(con, i, f"2022-01-{i:02d}")
            con.execute("delete from round_stats where fighter_id='aaaaaaaaaaaaaaaa'")
            observations, counts = candidates_from_db(con)
            # Five results exist, but one side has no complete paired statistics.
            self.assertEqual(observations, [])
            self.assertGreater(counts["excluded"]["not_enough_prefight_data"], 0)
        finally:
            con.close()

    def test_fold_training_only_uses_past_calendar_years(self):
        samples = [
            {"year": year, "score": (.58 if idx % 2 else .42), "won": idx % 2}
            for year in range(2019, 2026) for idx in range(60)
        ]
        report = evaluate(samples, 2025)
        self.assertEqual([f["train_n"] for f in report["folds"]], [240, 300, 360])
        self.assertEqual([f["test_n"] for f in report["folds"]], [60, 60, 60])
        self.assertEqual(report["status"], "evaluated")
        self.assertFalse(report["production_probability_approved"])
        self.assertIsNotNone(report["pooled"]["platt"])
        self.assertEqual(report["pooled"]["raw"]["n"], 180)

    def test_fails_closed_on_small_sample(self):
        small = [
            {"year": year, "score": .55, "won": idx % 2}
            for year in (2023, 2024, 2025) for idx in range(3)
        ]
        report = evaluate(small, 2025)
        self.assertEqual(report["status"], "insufficient_data")
        self.assertIsNone(report["pooled"]["platt"])
        self.assertFalse(report["beats_50pct_brier"])

    def test_elo_starts_neutral_and_updates_only_after_an_event_day(self):
        con = fixture_db()
        try:
            for i in range(1, 6):
                bout(con, i, f"2022-01-{i:02d}")
            bout(con, 6, "2023-02-15")
            bout(con, 7, "2023-02-15")
            obs, _ = candidates_from_db(con)
            self.assertEqual(len(obs), 2)
            self.assertAlmostEqual(elo_expected(1500, 1500), .5)
            self.assertGreater(obs[0]["elo"], .5)
            # No within-day Elo update can affect another bout.
            self.assertEqual(obs[0]["elo"], obs[1]["elo"])
            self.assertEqual(obs[0]["opposition"], obs[1]["opposition"])
            self.assertEqual(obs[0]["won"], obs[1]["won"])
        finally:
            con.close()

    def test_elo_never_uses_winner_side_as_a_prediction_feature(self):
        con = fixture_db()
        try:
            for i in range(1, 6):
                bout(con, i, f"2022-01-{i:02d}")
            bout(con, 6, "2023-01-10", winner="bbbbbbbbbbbbbbbb")
            obs, _ = candidates_from_db(con)
            self.assertEqual(len(obs), 1)
            # Database's a_id is ALWAYS the victor; target is instead
            # the lexicographically earlier athlete.
            self.assertEqual(obs[0]["won"], 0)
            self.assertGreater(obs[0]["elo"], .5)
        finally:
            con.close()

    def test_opposition_uses_opponents_pre_fight_elo_not_future_achievements(self):
        a, b = FighterHistory(), FighterHistory()
        a.add("win", None, None, None, opponent_rating=1650)
        a.add("loss", None, None, None, opponent_rating=1550)
        b.add("win", None, None, None, opponent_rating=1450)
        self.assertEqual(a.historical_opposition_elo(), 1600)
        self.assertEqual(b.historical_opposition_elo(), 1450)
        self.assertGreater(opposition_adjusted_score(.5, a, b), .5)
        self.assertEqual(opposition_adjusted_score(.5, a, FighterHistory()), .5)
        self.assertLessEqual(opposition_adjusted_score(.69, a, b), .7)

    def test_bootstrap_is_deterministic_and_blocked_by_date(self):
        samples = []
        for year in (2023, 2024, 2025):
            for i in range(40):
                samples.append({
                    "year": year, "date": f"{year}-01-{i//2+1:02d}",
                    "won": i % 2, "raw": .55 if i % 2 else .45,
                    "elo": .52 if i % 2 else .48,
                })
        first = cluster_bootstrap_brier_delta(samples, "raw", "elo", 100)
        self.assertEqual(first, cluster_bootstrap_brier_delta(samples, "raw", "elo", 100))
        self.assertEqual(first["replications"], 100)
        self.assertLess(first["ci95"][1], 0)
        self.assertIsNone(cluster_bootstrap_brier_delta(samples[:5], "raw", "elo"))

    def test_elo_and_opposition_baselines_share_exact_holdout_cohort(self):
        samples = [
            {"year": year, "date": f"{year}-03-{idx//3+1:02d}",
             "score": .56 if idx % 2 else .44,
             "opposition": .55 if idx % 2 else .45,
             "elo": .60 if idx % 2 else .40, "won": idx % 2,
             "features": [(.65 if idx % 2 else -.65), *([0.] * 7)]}
            for year in range(2019, 2026) for idx in range(60)
        ]
        report = evaluate(samples, 2025)
        self.assertEqual(report["status"], "evaluated")
        for name in ("raw", "baseline_50pct", "elo_400_k24",
                     "opposition_adjusted", "platt"):
            self.assertEqual(report["pooled"][name]["n"], 180)
        self.assertEqual(report["confidence_intervals"]["raw_minus_elo"]["replications"], 1000)
        self.assertGreater(report["confidence_intervals"]["raw_minus_elo"]["delta_brier"], 0)
        self.assertFalse(report["production_probability_approved"])

    def test_metric_features_preserve_opposite_direction_and_missingness(self):
        a, b = FighterHistory(), FighterHistory()
        for _ in range(5):
            a.add("win", 900, {"sig_l": 32, "sig_a": 48, "td_l": 2, "td_a": 4, "sub_att": 1},
                  {"sig_l": 20, "sig_a": 43, "td_l": 1, "td_a": 3, "sub_att": 0})
            b.add("loss", 900, {"sig_l": 20, "sig_a": 43, "td_l": 1, "td_a": 3, "sub_att": 0},
                  {"sig_l": 32, "sig_a": 48, "td_l": 2, "td_a": 4, "sub_att": 1})
        from fight_iq_backtest import WEIGHTS
        ab = pre_fight_features(a, b, WEIGHTS)
        ba = pre_fight_features(b, a, WEIGHTS)
        self.assertEqual(len(ab), len(FEATURE_KEYS))
        self.assertEqual(ab, [-v for v in ba])
        self.assertGreater(ab[1], 0)  # lower strikes absorbed => positive advantage
        self.assertEqual(pre_fight_features(FighterHistory(), FighterHistory(), WEIGHTS),
                         [0] * len(FEATURE_KEYS))

    def test_learned_candidate_trains_only_past_rows_and_is_order_antisymmetric(self):
        training = [
            {"features": [(.8 if i % 2 else -.8), *([0.] * 7)],
             "elo": .5, "won": i % 2}
            for i in range(200)
        ]
        coeffs = fit_logistic(training)
        self.assertIsNotNone(coeffs)
        a = {"features": [.8, *([0.] * 7)], "elo": .5}
        b = {"features": [-.8, *([0.] * 7)], "elo": .5}
        self.assertGreater(fitted_probability(a, coeffs), .5)
        self.assertAlmostEqual(fitted_probability(a, coeffs) +
                               fitted_probability(b, coeffs), 1., places=10)
        self.assertIsNone(fit_logistic(training[:3]))
        self.assertIsNone(fit_logistic([{"features": [0.] * 8, "won": 1}] * 120))

    def test_distribution_exposes_compression_not_success_claims(self):
        diagnostic = distribution_summary([.48, .5, .51, .6, .61])
        self.assertEqual(diagnostic["outside_40_to_60"], 1)
        self.assertEqual(diagnostic["share_40_to_60"], .8)
        self.assertIsNone(distribution_summary([]))

    def test_candidate_selection_requires_consistent_years_and_ci(self):
        years = [{"learned_stats": {"n": 40, "brier": .22, "log_loss": .64},
                  "platt": {"n": 40, "brier": .24, "log_loss": .67}} for _ in range(3)]
        report = {"folds": years,
                  "confidence_intervals": {"learned_stats_minus_platt": {"ci95": [-.03, -.01]}}}
        self.assertTrue(select_validated_candidate(report)["passes_research_gate"])
        report["folds"][1]["learned_stats"]["brier"] = .26
        self.assertFalse(select_validated_candidate(report)["passes_research_gate"])
        self.assertFalse(select_validated_candidate({})["production_probability_approved"])

    def test_symmetric_scale_preserves_complementary_fighters(self):
        past = [{"score": .57 if i % 2 else .43, "won": i % 2}
                for i in range(240)]
        scale = fit_symmetric_slope(past)
        self.assertIsNotNone(scale)
        self.assertGreater(scale, 1)
        self.assertLessEqual(scale, 8)
        self.assertAlmostEqual(apply_symmetric_slope(.65, scale) +
                               apply_symmetric_slope(.35, scale), 1., places=10)
        self.assertAlmostEqual(apply_symmetric_slope(.5, scale), .5, places=10)
        self.assertIsNone(fit_symmetric_slope(past[:5]))

    def test_symmetric_gate_requires_all_years_and_negative_ci(self):
        years = [{"symmetric": {"n": 50, "brier": .22, "log_loss": .63},
                  "raw": {"n": 50, "brier": .24, "log_loss": .66},
                  "symmetric_slope": 1.6} for _ in range(3)]
        r = {"folds": years,
             "confidence_intervals": {"symmetric_minus_raw": {"ci95": [-.03, -.01]}}}
        self.assertTrue(select_symmetric_index_candidate(r)["passes_research_gate"])
        r["folds"][2]["symmetric"]["log_loss"] = .68
        self.assertFalse(select_symmetric_index_candidate(r)["passes_research_gate"])
        self.assertFalse(select_symmetric_index_candidate(r)["production_probability_approved"])

    def test_reliability_and_training_not_fabricated(self):
        self.assertIsNone(metric_summary([]))
        self.assertIsNone(fit_platt([]))
        self.assertEqual(metric_summary([(.5, 0), (.5, 1)])["brier"], .25)
        self.assertEqual(metric_summary([(.5, 0), (.5, 1)])["ece_5_bins"], 0)


if __name__ == "__main__":
    unittest.main()
