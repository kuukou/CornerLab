"""Temporal, read-only Fight IQ backtest. No model is approved for production.

Uses ONLY completed earlier UFC bouts to reconstruct pre-fight career metrics.
Same-date bouts are evaluated together before any are added to the history.
The source's bout.a_id can be the winner: orientation is instead fighter ID order.
All outputs are aggregate; no fighter profiling, requests or data mutation.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import random
import sqlite3
from collections import defaultdict
from datetime import date
from pathlib import Path

from fight_iq_discrimination import (
    apply_symmetric_slope, distribution_summary, fit_logistic, fit_symmetric_slope,
    fitted_probability, pre_fight_features, select_symmetric_index_candidate,
    select_validated_candidate,
)

FIELDS = ("sig_l", "sig_a", "td_l", "td_a", "sub_att")
# Exactly match the seven fixed comparison weights and normalization scales.
WEIGHTS = (
    ("slpm", 5.0, 1.2, False),
    ("sapm", 5.0, 1.0, True),
    ("accuracy", .35, .8, False),
    ("defense", .35, .9, False),
    ("td15", 4.0, .8, False),
    ("tddef", .35, .9, False),
    ("sub15", 2.0, .5, False),
)
RECENT_WEIGHT = .65
MIN_CAREER_BOUTS = 5
MIN_CAREER_METRICS = 5
MIN_TRAIN = 100
MIN_HOLDOUT = 30
YEARS_REQUIRED = 3
ELO_INITIAL = 1500.0
ELO_K = 24.0
BOOTSTRAP_REPETITIONS = 1000
BOOTSTRAP_SEED = 20261210


def safe_ratio(a: int, b: int) -> float | None:
    return None if b <= 0 else a / b


def rounded(value: float | None, places: int = 2) -> float | None:
    # Rounded career features match the exporter's published precision.
    return None if value is None else round(value, places)


class FighterHistory:
    def __init__(self) -> None:
        self.bouts = 0
        self.recent: list[str] = []
        self.opponent_rating_sum = 0.0
        self.opponent_rating_count = 0
        self.seconds = 0
        self.totals = {k: 0 for k in ("sig_l", "sig_a", "op_sig_l", "op_sig_a",
                                      "td_l", "op_td_l", "op_td_a", "sub_att")}

    def add(self, result: str, duration: int | None, mine: dict | None, theirs: dict | None,
            opponent_rating: float | None = None) -> None:
        self.bouts += 1
        if opponent_rating is not None:
            self.opponent_rating_sum += opponent_rating
            self.opponent_rating_count += 1
        self.recent.insert(0, result)
        self.recent = self.recent[:5]
        if duration is None or mine is None or theirs is None:
            return
        self.seconds += duration
        for k in FIELDS:
            if k in self.totals:
                self.totals[k] += mine[k]
        for k in ("sig_l", "sig_a", "td_l", "td_a"):
            op = "op_" + k
            if op in self.totals:
                self.totals[op] += theirs[k]

    def metrics(self) -> dict[str, float | None]:
        t = self.totals
        minutes = self.seconds / 60
        if minutes <= 0:
            return {m[0]: None for m in WEIGHTS}
        sr = lambda n, d: rounded(safe_ratio(n, d))
        return {
            "slpm": rounded(t["sig_l"] / minutes),
            "sapm": rounded(t["op_sig_l"] / minutes),
            "accuracy": sr(t["sig_l"], t["sig_a"]),
            "defense": None if t["op_sig_a"] == 0 else round(1 - t["op_sig_l"] / t["op_sig_a"], 2),
            "td15": rounded(t["td_l"] / minutes * 15),
            "tddef": None if t["op_td_a"] == 0 else round(1 - t["op_td_l"] / t["op_td_a"], 2),
            "sub15": rounded(t["sub_att"] / minutes * 15),
        }

    def historical_opposition_elo(self) -> float | None:
        if self.opponent_rating_count == 0:
            return None
        return self.opponent_rating_sum / self.opponent_rating_count

    def recent_rate(self) -> float | None:
        if len(self.recent) != 5 or any(v not in ("win", "loss") for v in self.recent):
            return None
        return self.recent.count("win") / 5


def score_before(a: FighterHistory, b: FighterHistory) -> float | None:
    if a.bouts < MIN_CAREER_BOUTS or b.bouts < MIN_CAREER_BOUTS:
        return None
    am, bm = a.metrics(), b.metrics()
    total = weight_sum = 0.0
    valid = 0
    for key, scale, weight, reverse in WEIGHTS:
        x, y = am[key], bm[key]
        if x is None or y is None or not math.isfinite(x) or not math.isfinite(y) or x < 0 or y < 0:
            continue
        difference = max(-1.0, min(1.0, (x - y) / scale))
        total += difference * (-1 if reverse else 1) * weight
        weight_sum += weight
        valid += 1
    if valid < MIN_CAREER_METRICS:
        return None
    ar, br = a.recent_rate(), b.recent_rate()
    if ar is not None and br is not None:
        total += (ar - br) * RECENT_WEIGHT
        weight_sum += RECENT_WEIGHT
    return round((50 + 20 * total / weight_sum) / 100, 3)


def elo_expected(rating_a: float, rating_b: float) -> float:
    """Standard 400-point Elo logistic expectation, K=24, both constants fixed."""
    return 1 / (1 + 10 ** ((rating_b - rating_a) / 400))


def opposition_adjusted_score(score: float, a: FighterHistory, b: FighterHistory) -> float:
    """Research-only: small, prespecified shift toward the historically harder opposition.

    Opponent difficulty is defined using their *prior* Elo, never their current record.
    If one side lacks previous opponents, no adjustment is made.
    """
    left, right = a.historical_opposition_elo(), b.historical_opposition_elo()
    if left is None or right is None:
        return score
    return round(max(.3, min(.7, score + .05 * math.tanh((left - right) / 200))), 3)


def cluster_bootstrap_brier_delta(
    samples: list[dict], key_a: str, key_b: str, repetitions: int = BOOTSTRAP_REPETITIONS,
) -> dict | None:
    """95% *empirical* interval of paired Brier difference, blocked by calendar date.

    Bootstrap within each year; all bouts on an event date move together.
    This is uncertainty in historical *performance comparison*, not a confidence
    interval for a fighter's probability of winning.
    """
    if len(samples) < 30 or any(key not in row for row in samples for key in (key_a, key_b)):
        return None
    years: dict[int, dict[str, list[dict]]] = defaultdict(lambda: defaultdict(list))
    for sample in samples:
        years[sample["year"]][sample["date"]].append(sample)
    rng = random.Random(BOOTSTRAP_SEED)
    actual = sum((r[key_a] - r["won"]) ** 2 - (r[key_b] - r["won"]) ** 2 for r in samples) / len(samples)
    deltas = []
    for _ in range(repetitions):
        numerator = count = 0
        for year in sorted(years):
            groups = [years[year][key] for key in sorted(years[year])]
            for _ in range(len(groups)):
                drawn = groups[rng.randrange(len(groups))]
                numerator += sum((r[key_a] - r["won"]) ** 2 -
                                 (r[key_b] - r["won"]) ** 2 for r in drawn)
                count += len(drawn)
        deltas.append(numerator / count)
    deltas.sort()
    lo = deltas[int(.025 * repetitions)]
    hi = deltas[min(repetitions - 1, math.ceil(.975 * repetitions) - 1)]
    return {
        "delta_brier": round(actual, 6),
        "ci95": [round(lo, 6), round(hi, 6)],
        "unit": "paired brier loss difference; lower is better",
        "method": "year-stratified calendar-date block bootstrap",
        "replications": repetitions,
    }


def valid_stats(con: sqlite3.Connection) -> dict[str, dict[str, dict]]:
    """Accept only two complete contiguous corners and fully observed totals."""
    raw: dict[str, dict[str, list[dict]]] = defaultdict(lambda: defaultdict(list))
    for row in con.execute(
        "select bout_id, fighter_id, round, sig_l, sig_a, td_l, td_a, sub_att "
        "from round_stats order by bout_id, fighter_id, round"
    ):
        raw[row["bout_id"]][row["fighter_id"]].append(dict(row))
    out: dict[str, dict[str, dict]] = {}
    for bid, sides in raw.items():
        if len(sides) != 2:
            continue
        result: dict[str, dict] = {}
        for fid, rounds in sides.items():
            numbers = [r["round"] for r in rounds]
            if numbers != list(range(1, len(rounds) + 1)) or len(set(numbers)) != len(numbers):
                break
            if any(
                r[k] is None or not isinstance(r[k], int) or r[k] < 0 for r in rounds for k in FIELDS
            ):
                break
            if any(r["sig_l"] > r["sig_a"] or r["td_l"] > r["td_a"] for r in rounds):
                break
            result[fid] = {k: sum(r[k] for r in rounds) for k in FIELDS}
        if len(result) == 2:
            out[bid] = result
    return out


def candidates_from_db(con: sqlite3.Connection) -> tuple[list[dict], dict]:
    con.row_factory = sqlite3.Row
    rows = [dict(r) for r in con.execute(
        "select b.id, b.a_id, b.b_id, b.winner_id, b.outcome, b.duration_s, "
        "b.end_round, e.date from bouts b join events e on e.id=b.event_id "
        "where e.date is not null order by e.date, b.id"
    )]
    stats = valid_stats(con)
    state: dict[str, FighterHistory] = defaultdict(FighterHistory)
    ratings: dict[str, float] = defaultdict(lambda: ELO_INITIAL)
    observations: list[dict] = []
    reasons: dict[str, int] = defaultdict(int)
    for day in sorted({r["date"] for r in rows}):
        day_bouts = [r for r in rows if r["date"] == day]
        # Freeze all prefight Elo values for the whole date, including repeated fighters.
        prefight_ratings = dict(ratings)
        rating_before = lambda fid: prefight_ratings.get(fid, ELO_INITIAL)
        # All predictions at the same date see the exact SAME earlier history.
        for bout in day_bouts:
            if bout["outcome"] != "win" or bout["winner_id"] not in (bout["a_id"], bout["b_id"]):
                reasons["inconclusive"] += 1
                continue
            a, b = sorted((bout["a_id"], bout["b_id"]))
            result = score_before(state[a], state[b])
            if result is None:
                reasons["not_enough_prefight_data"] += 1
                continue
            observations.append({
                "date": day, "year": int(day[:4]), "score": result,
                "elo": elo_expected(rating_before(a), rating_before(b)),
                "features": pre_fight_features(state[a], state[b], WEIGHTS),
                "opposition": opposition_adjusted_score(result, state[a], state[b]),
                "won": int(bout["winner_id"] == a), "bout": bout["id"],
            })
        elo_deltas: dict[str, float] = defaultdict(float)
        for bout in day_bouts:
            winner, outcome = bout["winner_id"], bout["outcome"]
            duration = bout["duration_s"]
            sides = stats.get(bout["id"])
            # Complete, validated paired rounds AND known bout duration only.
            usable = (sides is not None and a_id_and_b_id_in_sides(bout, sides) and duration is not None and duration > 0
                      and bout["end_round"] is not None
                      and all(len(v) == bout["end_round"] for v in raw_bout_rounds(con, bout["id"]).values()))
            a, b = bout["a_id"], bout["b_id"]
            if outcome == "win" and winner in (a, b):
                expected = elo_expected(rating_before(a), rating_before(b))
                delta = ELO_K * ((1.0 if winner == a else 0.0) - expected)
                elo_deltas[a] += delta
                elo_deltas[b] -= delta
            elif outcome == "draw":
                expected = elo_expected(rating_before(a), rating_before(b))
                delta = ELO_K * (.5 - expected)
                elo_deltas[a] += delta
                elo_deltas[b] -= delta

            def result_for(fid: str) -> str:
                if outcome != "win":
                    return outcome
                if winner not in (a, b):
                    return "unknown"
                return "win" if winner == fid else "loss"

            state[a].add(result_for(a), duration if usable else None,
                         sides[a] if usable else None, sides[b] if usable else None,
                         rating_before(b)) 
            state[b].add(result_for(b), duration if usable else None,
                         sides[b] if usable else None, sides[a] if usable else None,
                         rating_before(a))
        for fighter_id, delta in elo_deltas.items():
            ratings[fighter_id] = rating_before(fighter_id) + delta
    return observations, {"historical_bouts": len(rows), "excluded": dict(sorted(reasons.items()))}


def a_id_and_b_id_in_sides(bout: dict, sides: dict) -> bool:
    return set(sides) == {bout["a_id"], bout["b_id"]}


def raw_bout_rounds(con: sqlite3.Connection, bid: str) -> dict[str, list[int]]:
    out: dict[str, list[int]] = defaultdict(list)
    for r in con.execute("select fighter_id, round from round_stats where bout_id=? order by fighter_id, round", (bid,)):
        out[r[0]].append(r[1])
    return out


def logit(p: float) -> float:
    p = min(.999999, max(.000001, p))
    return math.log(p / (1 - p))


def sigmoid(x: float) -> float:
    return 1 / (1 + math.exp(-max(-40, min(40, x))))


def fit_platt(training: list[dict]) -> tuple[float, float] | None:
    """Regularized, deterministic logistic mapping, trained ONLY on past years."""
    if len(training) < MIN_TRAIN or len({r["won"] for r in training}) < 2:
        return None
    bias, slope = 0.0, 1.0
    for _ in range(500):
        gb = gs = 0.0
        for r in training:
            x = logit(r["score"])
            err = sigmoid(bias + slope * x) - r["won"]
            gb += err
            gs += err * x
        count = len(training)
        # Soft L2 shrinkage on the slope; no future-year data whatsoever.
        bias -= .25 * (gb / count + .001 * bias)
        slope -= .25 * (gs / count + .003 * (slope - 1))
        slope = max(-8, min(8, slope))
    return bias, slope


def metric_summary(pairs: list[tuple[float, int]]) -> dict | None:
    if not pairs:
        return None
    n = len(pairs)
    brier = sum((p - y) ** 2 for p, y in pairs) / n
    loss = -sum(y * math.log(max(1e-10, min(1 - 1e-10, p))) +
                (1 - y) * math.log(max(1e-10, min(1 - 1e-10, 1 - p)))
                for p, y in pairs) / n
    bins: list[dict] = []
    ece = 0.0
    for bucket in range(5):
        members = [(p, y) for p, y in pairs if min(int(p * 5), 4) == bucket]
        if not members:
            continue
        predicted = sum(p for p, _ in members) / len(members)
        actual = sum(y for _, y in members) / len(members)
        ece += len(members) / n * abs(predicted - actual)
        bins.append({"range": [bucket / 5, (bucket + 1) / 5],
                     "n": len(members), "predicted": round(predicted, 4),
                     "actual": round(actual, 4)})
    return {"n": n, "brier": round(brier, 5), "log_loss": round(loss, 5),
            "ece_5_bins": round(ece, 5), "reliability": bins}


def evaluate(observations: list[dict], end_year: int) -> dict:
    # Three most recent *completed* calendar years only.
    holdouts = list(range(end_year - YEARS_REQUIRED + 1, end_year + 1))
    folds: list[dict] = []
    all_raw, all_base, all_calibrated = [], [], []
    all_elo, all_opposition = [], []
    paired_test_rows: list[dict] = []
    all_learned_stats, all_learned_elo = [], []
    all_symmetric: list[tuple[float, int]] = []
    distributions: dict[str, list[float]] = defaultdict(list)
    for year in holdouts:
        test = [r for r in observations if r["year"] == year]
        past = [r for r in observations if r["year"] < year]
        mapping = fit_platt(past)
        symmetric_slope = fit_symmetric_slope(past)
        learned_stats_fit = fit_logistic(past)
        learned_elo_fit = fit_logistic(past, include_elo=True)
        raw = [(r["score"], r["won"]) for r in test]
        baseline = [(0.5, r["won"]) for r in test]
        calibrated = [(sigmoid(mapping[0] + mapping[1] * logit(r["score"])), r["won"])
                      for r in test] if mapping else []
        # The research models share the exact same eligible fights, never a cherry-picked subset.
        models_available = all("elo" in r and "opposition" in r and "date" in r for r in test)
        elo = [(r["elo"], r["won"]) for r in test] if models_available else []
        opposition = [(r["opposition"], r["won"]) for r in test] if models_available else []
        symmetric = [(apply_symmetric_slope(r["score"], symmetric_slope), r["won"])
                     for r in test] if symmetric_slope is not None else []
        all_symmetric.extend(symmetric)
        if symmetric_slope is not None:
            distributions["symmetric"].extend(p for p, _ in symmetric)
        learned_stats = [(fitted_probability(r, learned_stats_fit), r["won"]) for r in test] if learned_stats_fit else []
        learned_elo = [(fitted_probability(r, learned_elo_fit, include_elo=True), r["won"]) for r in test] if learned_elo_fit else []
        all_learned_stats.extend(learned_stats)
        all_learned_elo.extend(learned_elo)
        distributions["raw"].extend(r["score"] for r in test)
        if mapping:
            distributions["platt"].extend(p for p, _ in calibrated)
        if learned_stats_fit:
            distributions["learned_stats"].extend(p for p, _ in learned_stats)
        if learned_elo_fit:
            distributions["learned_with_elo"].extend(p for p, _ in learned_elo)
        all_elo.extend(elo)
        all_opposition.extend(opposition)
        if models_available and mapping and learned_stats_fit and learned_elo_fit and symmetric_slope is not None:
            paired_test_rows.extend({
                "date": r["date"], "year": year, "won": r["won"],
                "raw": r["score"], "baseline": .5,
                "elo": r["elo"], "opposition": r["opposition"],
                "platt": sigmoid(mapping[0] + mapping[1] * logit(r["score"])),
                "symmetric": apply_symmetric_slope(r["score"], symmetric_slope),
                "learned_stats": fitted_probability(r, learned_stats_fit),
                "learned_with_elo": fitted_probability(r, learned_elo_fit, include_elo=True),
            } for r in test)
        all_raw.extend(raw)
        all_base.extend(baseline)
        all_calibrated.extend(calibrated)
        folds.append({
            "year": year, "train_n": len(past), "test_n": len(test),
            "eligible": len(test) >= MIN_HOLDOUT,
            "platt_mapping_trained_on_past": mapping is not None,
            "raw": metric_summary(raw), "baseline_50pct": metric_summary(baseline),
            "elo_400_k24": metric_summary(elo), "opposition_adjusted": metric_summary(opposition),
            "platt": metric_summary(calibrated),
            "symmetric": metric_summary(symmetric),
            "symmetric_slope": symmetric_slope,
            "learned_stats": metric_summary(learned_stats),
            "learned_with_elo": metric_summary(learned_elo),
        })
    eligible = all(f["eligible"] and f["platt_mapping_trained_on_past"] for f in folds)
    score = metric_summary(all_raw)
    reference = metric_summary(all_base)
    complete_comparison = (eligible and len(paired_test_rows) == len(all_raw)
                           and len(all_elo) == len(all_raw)
                           and len(all_symmetric) == len(all_raw)
                           and len(all_learned_stats) == len(all_raw)
                           and len(all_learned_elo) == len(all_raw))
    intervals = {
        "raw_minus_elo": cluster_bootstrap_brier_delta(paired_test_rows, "raw", "elo"),
        "platt_minus_elo": cluster_bootstrap_brier_delta(paired_test_rows, "platt", "elo"),
        "opposition_minus_elo": cluster_bootstrap_brier_delta(paired_test_rows, "opposition", "elo"),
        "raw_minus_50pct": cluster_bootstrap_brier_delta(paired_test_rows, "raw", "baseline"),
        "symmetric_minus_raw": cluster_bootstrap_brier_delta(paired_test_rows, "symmetric", "raw"),
        "symmetric_minus_platt": cluster_bootstrap_brier_delta(paired_test_rows, "symmetric", "platt"),
        "learned_stats_minus_platt": cluster_bootstrap_brier_delta(paired_test_rows, "learned_stats", "platt"),
        "learned_stats_minus_elo": cluster_bootstrap_brier_delta(paired_test_rows, "learned_stats", "elo"),
        "learned_with_elo_minus_platt": cluster_bootstrap_brier_delta(paired_test_rows, "learned_with_elo", "platt"),
    } if complete_comparison else None
    report = {
        "status": "evaluated" if eligible else "insufficient_data",
        "protocol": {
            "holdout_years": holdouts, "same_day_embargo": True,
            "predictor": "fixed Fight IQ 2.0 heuristic",
            "calibration": "regularized logistic/Platt mapping fit only on earlier years",
            "baseline": "fixed 50 percent, Elo 400-point K=24", "min_train": MIN_TRAIN,
            "elo_initial": ELO_INITIAL, "elo_k": ELO_K,
            "opposition_feature": "mean previous opponents' strictly prior-date Elo",
            "opposition_adjustment": "heuristic +0.05*tanh(Elo-difference/200), research only",
            "min_test_per_year": MIN_HOLDOUT,
            "candidate_training": "L2 logistic on seven individually normalized prefight metric differences, recent form and optionally Elo",
            "candidate_selection": "fixed hyperparameters, no tuning on holdout",
            "historical_career_as_of_each_date": True,
        },
        "folds": folds,
        "pooled": {
            "raw": score,
            "baseline_50pct": reference,
            "elo_400_k24": metric_summary(all_elo) if complete_comparison else None,
            "opposition_adjusted": metric_summary(all_opposition) if complete_comparison else None,
            # Skip pooling calibrated metric if some years lack a trained calibrator.
            "platt": metric_summary(all_calibrated) if eligible else None,
            "symmetric": metric_summary(all_symmetric) if complete_comparison else None,
            "learned_stats": metric_summary(all_learned_stats) if complete_comparison else None,
            "learned_with_elo": metric_summary(all_learned_elo) if complete_comparison else None,
        },
        "beats_50pct_brier": bool(eligible and score and reference and score["brier"] < reference["brier"]),
        "beats_50pct_log_loss": bool(eligible and score and reference and score["log_loss"] < reference["log_loss"]),
        "confidence_intervals": intervals,
        "score_spread": {k: distribution_summary(v) for k, v in distributions.items()},
        "compression_diagnosis": {
            "legacy_score_formula": "0.5 + 0.2 * weighted mean of clipped standardized differences",
            "legacy_ceiling": [0.3, 0.7],
            "note": "Dividing weighted differences by total weight and multiplying by 0.2 compresses ordinary observations near 0.5.",
        },
        "beats_elo_brier_with_cluster_ci": bool(
            intervals and intervals["raw_minus_elo"] and
            intervals["raw_minus_elo"]["ci95"][1] < 0
        ),
        # Never auto-authorize production probabilities based only on this prototype.
        "production_probability_approved": False,
        "limitations": [
            "No strength-of-opposition adjustment or category stratification.",
            "Same-day results excluded from every pre-fight feature.",
            "No odds, injuries or historically frozen opponent metadata.",
            "Current prototype is NOT a published or calibrated win probability.",
            "Bootstrap ranges quantify model-error difference, not a fighter's win-probability interval.",
            "Elo and historical-opponent means use UFC results only, no external bouts.",
            "Elo K and opposition shift are fixed exploratory choices, not validated hyperparameters.",
            "Requires external validation and fighter-level uncertainty before production.",
        ],
    }
    report["candidate_gate"] = select_validated_candidate(report)
    report["symmetric_candidate_gate"] = select_symmetric_index_candidate(report)
    return report


def run(db: Path, end_year: int) -> dict:
    if not db.is_file():
        raise FileNotFoundError("Read-only historical database unavailable")
    sha = hashlib.sha256(db.read_bytes()).hexdigest()
    con = sqlite3.connect(f"file:{db.resolve()}?mode=ro", uri=True)
    try:
        observation, counts = candidates_from_db(con)
    finally:
        con.close()
    return {
        "source": {"database_sha256": sha, **counts, "eligible_predictions": len(observation)},
        **evaluate(observation, end_year),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run leak-resistant offline Fight IQ research audit")
    parser.add_argument("--db", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--end-year", type=int, default=date.today().year - 1)
    args = parser.parse_args()
    if not 2000 <= args.end_year <= date.today().year - 1:
        parser.error("--end-year must be a completed calendar year")
    report = run(args.db, args.end_year)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, indent=2, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")
    print(json.dumps({k: report[k] for k in ("status", "source", "pooled")}, ensure_ascii=False))


if __name__ == "__main__":
    main()
