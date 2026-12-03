from datetime import date

from cornerlab_pipeline.metrics import derive, is_finish


def fight(outcome, method, rnd, d):
    return {"outcome": outcome, "method": method, "round": rnd, "date": d}


def test_derive_basic():
    fighter = {
        "career": {"sig_strikes_landed_per_min": 5.0, "sig_strikes_absorbed_per_min": 3.25},
        "fights": [
            fight("win", "KO/TKO", 1, date(2024, 1, 1)),
            fight("win", "U-DEC", 3, date(2024, 6, 1)),
            fight("loss", "SUB", 2, date(2023, 1, 1)),
            fight("upcoming", None, None, date(2026, 12, 1)),
        ],
    }
    d = derive(fighter)
    assert d["ufc_fights"] == 3 and d["ufc_wins"] == 2 and d["ufc_losses"] == 1
    assert d["finish_rate"] == 0.5
    assert d["finished_rate"] == 1.0
    assert d["striking_differential"] == 1.75
    assert d["recent_form"] == ["win", "win", "loss"]  # mais recente primeiro
    assert d["avg_final_round"] == 2.0


def test_is_finish():
    assert is_finish("KO/TKO") and is_finish("SUB") and not is_finish("S-DEC")
    assert not is_finish(None)
