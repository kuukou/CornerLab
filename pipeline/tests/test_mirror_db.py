"""Carga do espelho CSV → banco SQLite → snapshot, com CSVs SINTÉTICOS no formato do espelho."""

import sqlite3

import pytest

from cornerlab_pipeline.db import DatabaseBlockedError, build
from cornerlab_pipeline.export import career_from_totals, export
from cornerlab_pipeline.publish import load_snapshot, write_snapshot
from cornerlab_pipeline.sources.mirror_csv import MirrorError, fight_duration, load

E1, E2 = "e000000000000001", "e000000000000002"
A, B, C, D1, D2 = ("a" * 16, "b" * 16, "c" * 16, "d" * 15 + "1", "d" * 15 + "2")
F1, F2, F3, F4 = ("1" * 16, "2" * 16, "3" * 16, "4" * 16)
U = "http://ufcstats.com"


def write_mirror(tmp_path, extra_results=""):
    (tmp_path / "ufc_event_details.csv").write_text(
        "EVENT,URL,DATE,LOCATION\n"
        f'Test Night 2,{U}/event-details/{E2},"March 01, 2025","Rio, Brasil"\n'
        f'Test Night 1,{U}/event-details/{E1},"January 10, 2025","Las Vegas, USA"\n'
    )
    (tmp_path / "ufc_fighter_details.csv").write_text(
        "FIRST,LAST,NICKNAME,URL\n"
        f"Ana,Alfa,,{U}/fighter-details/{A}\n"
        f"Bia,Beta,Raio,{U}/fighter-details/{B}\n"
        f"Cris,Gama,,{U}/fighter-details/{C}\n"
        f"Duda,Dup,,{U}/fighter-details/{D1}\n"
        f"Duda,Dup,,{U}/fighter-details/{D2}\n"
    )
    (tmp_path / "ufc_fighter_tott.csv").write_text(
        "FIGHTER,HEIGHT,WEIGHT,REACH,STANCE,DOB,URL\n"
        f'Ana Alfa,"5\' 6""",125 lbs.,"66""",Orthodox,"Jan 01, 1995",{U}/fighter-details/{A}\n'
        f'Bia Beta,--,125 lbs.,--,,--,{U}/fighter-details/{B}\n'
    )
    (tmp_path / "ufc_fight_results.csv").write_text(
        "EVENT,BOUT,OUTCOME,WEIGHTCLASS,METHOD,ROUND,TIME,TIME FORMAT,REFEREE,DETAILS,URL\n"
        f"Test Night 2 ,Ana Alfa vs. Cris Gama,L/W,UFC Women's Flyweight Title Bout,KO/TKO ,2,1:30,5 Rnd (5-5-5-5-5),Ref,Punch ,{U}/fight-details/{F3}\n"
        f"Test Night 1 ,Ana Alfa vs. Bia Beta,W/L,Women's Flyweight Bout,Decision - Unanimous ,3,5:00,3 Rnd (5-5-5),Ref,30-27.,{U}/fight-details/{F1}\n"
        f"Test Night 1 ,Bia Beta vs. Duda Dup,W/L,Women's Flyweight Bout,Submission ,1,2:00,3 Rnd (5-5-5),Ref,RNC,{U}/fight-details/{F2}\n"
        + extra_results
    )
    rows = []
    for r in (1, 2, 3):
        rows.append(f"Test Night 1,Ana Alfa vs. Bia Beta,Round {r},Ana Alfa,0,10 of 20,50%,12 of 22,1 of 2,50%,0,0,1:00,8 of 15,1 of 2,1 of 3,9 of 18,1 of 2,0 of 0")
        rows.append(f"Test Night 1,Ana Alfa vs. Bia Beta,Round {r},Bia Beta,0.0,5 of 20,25%,6 of 21,0 of 3,0%,1.0,0,0:00,4 of 15,1 of 3,0 of 2,5 of 20,0 of 0,0 of 0")
    (tmp_path / "ufc_fight_stats.csv").write_text(
        "EVENT,BOUT,ROUND,FIGHTER,KD,SIG.STR.,SIG.STR. %,TOTAL STR.,TD,TD %,SUB.ATT,REV.,CTRL,HEAD,BODY,LEG,DISTANCE,CLINCH,GROUND\n"
        + "\n".join(rows) + "\n"
    )
    return tmp_path


def test_load_validates_and_quarantines_ambiguous(tmp_path):
    data = load(write_mirror(tmp_path), "rev1")
    assert set(data.bouts) == {F1, F3}  # F2 envolve "Duda Dup", nome ambíguo
    assert any(q[1] == F2 and "nome-ambiguo" in q[2] for q in data.quarantine.items)
    b3 = data.bouts[F3]
    assert b3.winner_id == C and b3.title_fight and b3.weight_class == "Women's Flyweight"
    assert b3.duration_s == 300 + 90
    b1 = data.bouts[F1]
    assert b1.method == "U-DEC" and b1.method_detail is None  # placar dos juízes não é publicado
    assert len(b1.rounds[A]) == 3 and b1.rounds[B][0].kd == 0


def test_override_resolves_ambiguous_name(tmp_path):
    write_mirror(tmp_path)
    ov = tmp_path / "ov.csv"
    ov.write_text(f"fight_id,fighter_name,fighter_id,justificativa\n{F2},Duda Dup,{D2},conferido\n")
    data = load(tmp_path, "rev1", ov)
    assert data.bouts[F2].b_id == D2


def test_bad_header_stops_load(tmp_path):
    write_mirror(tmp_path)
    (tmp_path / "ufc_fight_stats.csv").write_text("EVENTO,LUTA\n")
    with pytest.raises(MirrorError):
        load(tmp_path, "rev1")


def test_landed_greater_than_attempted_is_quarantined(tmp_path):
    write_mirror(tmp_path)
    p = tmp_path / "ufc_fight_stats.csv"
    p.write_text(p.read_text().replace("10 of 20", "30 of 20", 1))
    data = load(tmp_path, "rev1")
    assert data.bouts[F1].rounds == {}  # lado incompleto → sem estatística
    assert any("acertos maiores" in q[2] for q in data.quarantine.items)


def test_db_export_and_snapshot(tmp_path):
    data = load(write_mirror(tmp_path / "m" if (tmp_path / "m").mkdir() is None else None), "rev1")
    db = tmp_path / "db" / "x.sqlite"
    res = build(data, db)
    assert res.counts["bouts"] == 2 and res.counts["round_stats"] == 6
    snap = export(db)
    ana = next(f for f in snap.fighters if f.id == A)
    assert ana.record.wins == 1 and ana.record.losses == 1 and ana.record_scope == "ufc"
    # 3 rounds de 5 min: 30 de 60 golpes, 15 min de luta → 2,00/min; precisão 50%
    assert ana.career.sig_strikes_landed_per_min == 2.0
    assert ana.career.sig_strike_accuracy == 0.5
    assert ana.career.sig_strike_defense == 0.75  # adversária acertou 15 de 60
    assert ana.career.takedowns_per_15 == 3.0 and ana.career.takedown_defense == 1.0
    assert ana.fights[0].fight_id == F3 and ana.fights[0].sig_strikes is None  # sem stats
    assert ana.weight_class == "Women's Flyweight" and ana.height_cm == 167.6
    manifest = write_snapshot(snap, tmp_path / "pub")
    assert manifest.source_revision == "rev1" and "events/" + E1 + ".json" in manifest.files
    assert load_snapshot(tmp_path / "pub") is not None


def test_reload_tracks_changes_and_blocks_big_drop(tmp_path):
    m = write_mirror(tmp_path / "m" if (tmp_path / "m").mkdir() is None else None)
    db = tmp_path / "x.sqlite"
    build(load(m, "rev1"), db)
    # Correção na fonte: resultado da luta F1 muda → registrado em `changes`
    p = m / "ufc_fight_results.csv"
    p.write_text(p.read_text().replace("Ana Alfa vs. Bia Beta,W/L", "Ana Alfa vs. Bia Beta,NC/NC"))
    res = build(load(m, "rev2"), db)
    assert res.changes >= 1
    con = sqlite3.connect(db)
    assert con.execute("select count(*) from loads").fetchone()[0] == 2
    con.close()
    # Fonte esvaziada → bloqueio, banco anterior intacto
    p.write_text(p.read_text().splitlines()[0] + "\n")
    with pytest.raises(DatabaseBlockedError):
        build(load(m, "rev3"), db)
    con = sqlite3.connect(db)
    assert con.execute("select count(*) from bouts").fetchone()[0] == 2
    con.close()


def test_duration_and_career_edge_cases():
    assert fight_duration("3 Rnd (5-5-5)", 3, "5:00") == 900
    assert fight_duration("No Time Limit", 1, "12:00") is None
    assert fight_duration("3 Rnd (5-5-5)", 4, "1:00") is None
    empty = career_from_totals([])
    assert all(v is None for v in empty.values())
