"""The existing SQLite round_stats table is the only historical source."""
import sqlite3

import pytest
from pydantic import ValidationError

from cornerlab_pipeline.export import _round_details
from cornerlab_pipeline.models import RoundLine


def make_db():
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute("""
        create table round_stats (
            bout_id text, fighter_id text, round integer,
            sig_l integer, sig_a integer, td_l integer, td_a integer,
            kd integer, sub_att integer, ctrl_s integer
        )
    """)
    return con


def add(con, fight, fighter, rnd, sig_l=8, sig_a=15, td_l=1, td_a=2):
    con.execute(
        "insert into round_stats values (?,?,?,?,?,?,?,?,?,?)",
        (fight, fighter, rnd, sig_l, sig_a, td_l, td_a, 0, 0, 28),
    )


def test_paired_rounds_and_exact_opponent_numbers():
    con = make_db()
    add(con, "fight", "fighter-a", 1, 14, 25, 2, 3)
    add(con, "fight", "fighter-b", 1, 7, 18, 1, 4)
    add(con, "fight", "fighter-a", 2, 6, 11, 0, 1)
    add(con, "fight", "fighter-b", 2, 13, 29, 0, 0)
    output = _round_details(con)
    con.close()
    a = [RoundLine.model_validate(row) for row in output["fight", "fighter-a"]]
    b = [RoundLine.model_validate(row) for row in output["fight", "fighter-b"]]
    assert len(a) == len(b) == 2
    assert a[0].sig_strikes == 14 and a[0].sig_strikes_against == 7
    assert a[0].sig_attempted == 25 and a[0].sig_attempted_against == 18
    assert b[0].takedowns == 1 and b[0].takedowns_against == 2
    assert a[1].sig_strikes == 6 and a[1].sig_strikes_against == 13


def test_missing_second_fighter_does_not_become_zero():
    con = make_db()
    add(con, "fight", "fighter-a", 1)
    assert _round_details(con) == {}
    con.close()


def test_missing_striking_row_is_not_published_as_complete_round():
    con = make_db()
    add(con, "fight", "fighter-a", 1, sig_l=None, sig_a=None)
    add(con, "fight", "fighter-b", 1)
    assert _round_details(con) == {}
    con.close()


def test_round_contract_rejects_malformed_counts():
    with pytest.raises(ValidationError):
        RoundLine(round=1, sig_strikes=20, sig_attempted=10)
    with pytest.raises(ValidationError):
        RoundLine(round=6)
    with pytest.raises(ValidationError):
        RoundLine(round=2, takedowns_against=-1)


def test_unknown_field_remains_null_not_zero():
    line = RoundLine(round=2, sig_strikes=0, sig_attempted=0)
    assert line.sig_strikes == 0
    assert line.control_seconds is None


def test_duplicate_row_for_same_fighter_quarantines_entire_round():
    con = make_db()
    add(con, "fight", "fighter-a", 1, sig_l=5, sig_a=8)
    add(con, "fight", "fighter-b", 1, sig_l=3, sig_a=7)
    # Prior implementation silently kept the last row for fighter-a.
    add(con, "fight", "fighter-a", 1, sig_l=99, sig_a=100)
    assert _round_details(con) == {}
    con.close()


def test_duplicate_row_in_round_two_does_not_corrupt_valid_round_one():
    con = make_db()
    for rnd in (1, 2):
        add(con, "fight", "fighter-a", rnd)
        add(con, "fight", "fighter-b", rnd)
    add(con, "fight", "fighter-b", 2, sig_l=9, sig_a=12)
    rows = _round_details(con)
    assert [r["round"] for r in rows["fight", "fighter-a"]] == [1]
    assert [r["round"] for r in rows["fight", "fighter-b"]] == [1]
    con.close()


def test_second_bout_is_unaffected_by_duplicate_from_other_bout():
    con = make_db()
    add(con, "bad", "fighter-a", 1)
    add(con, "bad", "fighter-a", 1)
    add(con, "bad", "fighter-b", 1)
    add(con, "good", "fighter-c", 1)
    add(con, "good", "fighter-d", 1)
    rows = _round_details(con)
    assert ("bad", "fighter-a") not in rows
    assert [r["round"] for r in rows["good", "fighter-c"]] == [1]
    con.close()
