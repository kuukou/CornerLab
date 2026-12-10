"""Out-of-sample diagnosis for Fight IQ score compression.

This module uses only *past* reconstructed per-fight features. Predictions and
coefficient candidates are RESEARCH ONLY. No model is exported to the web.
"""
from __future__ import annotations

import math

FEATURE_KEYS = (
    "slpm", "sapm", "accuracy", "defense", "td15", "tddef", "sub15", "recent",
)
MIN_TRAIN = 100
L2 = .07
EPOCHS = 600
LEARNING_RATE = .7


def pre_fight_features(a, b, weights: tuple) -> list[float]:
    """Oriented, bounded per-stat differences, 0 for unavailable pairs only.

    Missingness is not claimed to mean an observed performance of zero:
    zero here is a neutral classifier input, and eligibility is enforced by
    the separate original simulator.
    """
    left, right = a.metrics(), b.metrics()
    values = []
    for key, scale, _weight, reverse in weights:
        av, bv = left[key], right[key]
        if av is None or bv is None or not math.isfinite(av) or not math.isfinite(bv):
            values.append(0.0)
        else:
            diff = max(-1, min(1, (av - bv) / scale))
            values.append(-diff if reverse else diff)
    recent_a, recent_b = a.recent_rate(), b.recent_rate()
    values.append(recent_a - recent_b if recent_a is not None and recent_b is not None else 0.0)
    return values


def logistic(z: float) -> float:
    return 1 / (1 + math.exp(-max(-30, min(30, z))))


def fit_logistic(training: list[dict], include_elo: bool = False) -> list[float] | None:
    """Deterministic L2-penalized logistic training, strictly prior years only.

    Uses fixed hyperparameters; no optimization is performed on test years.
    Intercept is unpenalized; all feature weights are penalized.
    """
    n = len(training)
    if n < MIN_TRAIN or len({r["won"] for r in training}) != 2:
        return None
    count = len(FEATURE_KEYS) + int(include_elo)
    if any("features" not in r or len(r["features"]) != len(FEATURE_KEYS) for r in training):
        return None
    if include_elo and any("elo" not in r for r in training):
        return None
    inputs = [
        [1.0, *r["features"], *([max(-1, min(1, (r["elo"] - .5) * 4))] if include_elo else [])]
        for r in training
    ]
    coefficients = [0.0] * (count + 1)
    for _ in range(EPOCHS):
        gradients = [0.0] * (count + 1)
        for row, values in zip(training, inputs):
            error = logistic(sum(c * f for c, f in zip(coefficients, values))) - row["won"]
            for i, feature in enumerate(values):
                gradients[i] += error * feature
        for i in range(count + 1):
            shrink = L2 * coefficients[i] if i else 0.0
            coefficients[i] -= LEARNING_RATE * (gradients[i] / n + shrink)
    return coefficients


def fitted_probability(row: dict, coefficients: list[float], include_elo: bool = False) -> float:
    features = [1.0, *row["features"]]
    if include_elo:
        features.append(max(-1, min(1, (row["elo"] - .5) * 4)))
    return logistic(sum(c * f for c, f in zip(coefficients, features)))


def distribution_summary(probabilities: list[float]) -> dict | None:
    if not probabilities:
        return None
    mean = sum(probabilities) / len(probabilities)
    return {
        "n": len(probabilities),
        "mean": round(mean, 5),
        "stddev": round((sum((p - mean) ** 2 for p in probabilities) / len(probabilities)) ** .5, 5),
        "share_40_to_60": round(sum(.4 <= p <= .6 for p in probabilities) / len(probabilities), 5),
        "share_45_to_55": round(sum(.45 <= p <= .55 for p in probabilities) / len(probabilities), 5),
        "outside_40_to_60": sum(p < .4 or p > .6 for p in probabilities),
        "p05": round(sorted(probabilities)[int(.05 * (len(probabilities) - 1))], 4),
        "p95": round(sorted(probabilities)[int(.95 * (len(probabilities) - 1))], 4),
    }


def fit_symmetric_slope(training: list[dict]) -> float | None:
    """Single-parameter temperature learned only on older fights.

    No intercept: swapping sides always gives complementary values.
    Slope is nonnegative and bounded; ordinary evidence may sharpen but
    a fabricated spread from multiplying scores arbitrarily is not allowed.
    """
    if len(training) < MIN_TRAIN or len({r["won"] for r in training}) != 2:
        return None
    from fight_iq_backtest import logit
    slope = 1.0
    for _ in range(700):
        gradient = sum(
            (logistic(slope * logit(r["score"])) - r["won"]) * logit(r["score"])
            for r in training
        ) / len(training)
        # Weak L2 shrinkage toward original score scaling, chosen ahead of holdout.
        slope = max(0.0, min(8.0, slope - 8.0 * (gradient + .002 * (slope - 1.0))))
    return round(slope, 6)


def apply_symmetric_slope(p: float, slope: float) -> float:
    from fight_iq_backtest import logit
    return logistic(slope * logit(p))


def select_symmetric_index_candidate(report: dict) -> dict:
    """Research promotion is distinct from predicting true win probabilities.

    Baseline is the currently deployed raw index. Strict comparisons must
    improve held-out Brier/log loss for EACH year and CI95% must exclude 0.
    """
    folds = report.get("folds", [])
    interval = (report.get("confidence_intervals") or {}).get("symmetric_minus_raw")
    eligible = bool(len(folds) == 3 and all(
        f.get("symmetric") and f.get("raw") and
        f["symmetric"]["n"] == f["raw"]["n"] and
        f["symmetric"]["brier"] < f["raw"]["brier"] and
        f["symmetric"]["log_loss"] < f["raw"]["log_loss"] and
        f.get("symmetric_slope") is not None and
        .5 <= f["symmetric_slope"] <= 4
        for f in folds
    ))
    significant = bool(interval and interval["ci95"][1] < 0)
    return {
        "beats_raw_each_year": eligible,
        "paired_brier_ci_excludes_zero": significant,
        "passes_research_gate": eligible and significant,
        "production_probability_approved": False,
    }


def select_validated_candidate(report: dict) -> dict:
    """Explicit fail-closed gates. Never automatically authorizes production.

    Report must have complete, identical out-of-time cohort and improved
    Brier + log loss in EACH held-out year, plus paired Brier CI below zero.
    """
    tests = report.get("folds", [])
    ci = (report.get("confidence_intervals") or {}).get("learned_stats_minus_platt")
    improved_years = bool(len(tests) == 3 and all(
        fold.get("learned_stats") and fold.get("platt") and
        fold["learned_stats"]["n"] == fold["platt"]["n"] and
        fold["learned_stats"]["brier"] < fold["platt"]["brier"] and
        fold["learned_stats"]["log_loss"] < fold["platt"]["log_loss"]
        for fold in tests
    ))
    statistically_better = bool(ci and ci["ci95"][1] < 0)
    return {
        "candidate": "trained_logistic_individual_metrics",
        "improves_each_year_vs_platt": improved_years,
        "paired_brier_95pct_below_zero": statistically_better,
        "passes_research_gate": improved_years and statistically_better,
        "production_probability_approved": False,
    }
