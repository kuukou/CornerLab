import json
from dataclasses import replace

import pytest

from cornerlab_pipeline.config import PublishGuards
from cornerlab_pipeline.fixtures import build
from cornerlab_pipeline.metrics import derive, neutralize_empty_career
from cornerlab_pipeline.publish import (
    PublishBlockedError,
    Snapshot,
    apply_guards,
    cross_validate,
    load_snapshot,
    write_snapshot,
)


def real(snap: Snapshot) -> Snapshot:
    return replace(snap, is_fixture=False)


def test_fixture_snapshot_is_consistent():
    assert cross_validate(build()) == []


def test_roundtrip_and_integrity(tmp_path):
    out = tmp_path / "pub"
    manifest = write_snapshot(build(), out)
    assert manifest.is_fixture and manifest.counts["fighters"] == 8
    loaded = load_snapshot(out)
    assert loaded is not None and len(loaded.fighters) == 8

    # Adulterar um arquivo publicado deve ser detectado
    target = out / "events.json"
    target.write_text(target.read_text().replace("Demo", "Fake", 1))
    with pytest.raises(PublishBlockedError):
        load_snapshot(out)


def test_broken_reference_blocks_publication(tmp_path):
    snap = build()
    snap.fighters.pop(0)
    with pytest.raises(PublishBlockedError):
        write_snapshot(snap, tmp_path / "pub")


def test_volume_drop_blocks():
    prev = real(build())
    new = real(build())
    new.fighters[:] = new.fighters[:2]
    with pytest.raises(PublishBlockedError):
        apply_guards(new, prev, PublishGuards())


def test_record_regression_is_quarantined():
    prev = real(build())
    new = real(build())
    f = new.fighters[0]
    new.fighters[0] = f.model_copy(update={"record": f.record.model_copy(
        update={"wins": f.record.wins - 1})})
    merged = apply_guards(new, prev, PublishGuards())
    kept = next(x for x in merged.fighters if x.id == f.id)
    assert kept.record.wins == f.record.wins  # versão anterior preservada
    assert any("regressao-de-cartel" in q for q in merged.quarantined)


def test_cancelled_upcoming_event_is_not_carried_over():
    prev = real(build())
    new = real(build())
    new.events[:] = [e for e in new.events if e.status == "completed"]
    merged = apply_guards(new, prev, PublishGuards(max_event_drop_ratio=1.0))
    assert all(e.status == "completed" for e in merged.events)


def test_debut_career_zeros_become_none():
    raw = {"fights": [], "career": {"sig_strike_accuracy": 0.0, "takedowns_per_15": 0.0}}
    assert neutralize_empty_career(raw)["career"] == {
        "sig_strike_accuracy": None, "takedowns_per_15": None}
    d = derive({**raw, "career": {"sig_strikes_landed_per_min": 0.0,
                                  "sig_strikes_absorbed_per_min": 0.0}})
    assert d["striking_differential"] is None and d["finish_rate"] is None


def test_published_json_has_no_nan(tmp_path):
    write_snapshot(build(), tmp_path / "pub")
    for path in (tmp_path / "pub").rglob("*.json"):
        text = path.read_text()
        json.loads(text)
        assert "NaN" not in text and "Infinity" not in text
