"""Parsers testados contra HTML SINTÉTICO que reproduz a estrutura do UFCStats.

Os nomes e números abaixo não são reais. Quando o primeiro run real for salvo com
``--save-raw``, recortes reais devem ser adicionados aqui como testes de regressão.
"""

from datetime import date

import pytest

from cornerlab_pipeline.sources import ufcstats as uf

A = "aaaaaaaaaaaaaaaa"
B = "bbbbbbbbbbbbbbbb"
EV = "eeeeeeeeeeeeeeee"
F1 = "1111111111111111"
F2 = "2222222222222222"

EVENT_LIST = f"""
<table class="b-statistics__table-events"><tbody>
<tr class="b-statistics__table-row"><td></td></tr>
<tr class="b-statistics__table-row">
  <td class="b-statistics__table-col"><i class="b-statistics__table-content">
    <a href="https://www.ufcstats.com/event-details/{EV}" class="b-link b-link_style_black">
      Test Fight Night: One vs. Two </a>
    <span class="b-statistics__date"> December 13, 2026 </span></i></td>
  <td class="b-statistics__table-col b-statistics__table-col_style_big-top-padding">
    Las Vegas, Nevada, USA </td>
</tr></tbody></table>
"""


def p(*vals):
    return "".join(f'<p class="b-fight-details__table-text">{v}</p>' for v in vals)


def fighter_links(x, y, xn="One Fighter", yn="Two Fighter"):
    return p(f'<a class="b-link" href="https://www.ufcstats.com/fighter-details/{x}">{xn}</a>',
             f'<a class="b-link" href="https://www.ufcstats.com/fighter-details/{y}">{yn}</a>')


EVENT_DETAIL = f"""
<h2 class="b-content__title"><span class="b-content__title-highlight"> Test Fight Night </span></h2>
<ul class="b-list__box-list">
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">Date:</i> December 13, 2026</li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">Location:</i> Las Vegas, Nevada, USA</li>
</ul>
<table class="b-fight-details__table"><tbody>
<tr class="b-fight-details__table-row" data-link="https://www.ufcstats.com/fight-details/{F1}">
 <td><p><a class="b-flag"><i class="b-flag__text">win</i></a></p></td>
 <td>{fighter_links(A, B)}</td>
 <td>{p(1, 0)}</td><td>{p(45, 30)}</td><td>{p(0, 2)}</td><td>{p(0, 0)}</td>
 <td><p class="b-fight-details__table-text">Lightweight
     <img src="http://1e49bc5171d173577ecd-1323f4090557a33db01577564f60846c.r80.cf1.rackcdn.com/belt.png"></p></td>
 <td>{p("KO/TKO", "Punches")}</td><td>{p(2)}</td><td>{p("3:41")}</td>
</tr>
<tr class="b-fight-details__table-row" data-link="https://www.ufcstats.com/fight-details/{F2}">
 <td><p><a class="b-flag"><i class="b-flag__text">draw</i></a><a class="b-flag"><i class="b-flag__text">draw</i></a></p></td>
 <td>{fighter_links(B, A)}</td>
 <td>{p(0, 0)}</td><td>{p(60, 61)}</td><td>{p(1, 1)}</td><td>{p(0, 0)}</td>
 <td>{p("Women's Flyweight")}</td>
 <td>{p("M-DEC", "")}</td><td>{p(3)}</td><td>{p("5:00")}</td>
</tr>
</tbody></table>
"""

FIGHTER_DETAIL = f"""
<span class="b-content__title-highlight"> One Fighter </span>
<span class="b-content__title-record"> Record: 15-3-0 (1 NC) </span>
<p class="b-content__Nickname"> The Test </p>
<ul>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">Height:</i> 5' 10" </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">Weight:</i> 155 lbs. </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">Reach:</i> 72" </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">STANCE:</i> Southpaw </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">DOB:</i> Jul 12, 1995 </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">SLpM:</i> 4.52 </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">Str. Acc.:</i> 51% </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">SApM:</i> 3.10 </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">Str. Def:</i> 58% </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">TD Avg.:</i> 1.20 </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">TD Acc.:</i> 40% </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">TD Def.:</i> 75% </li>
 <li class="b-list__box-list-item"><i class="b-list__box-item-title">Sub. Avg.:</i> 0.5 </li>
</ul>
<table class="b-fight-details__table"><tbody>
<tr class="b-fight-details__table-row"><td></td></tr>
<tr class="b-fight-details__table-row" data-link="https://www.ufcstats.com/fight-details/{F2}">
 <td><p><a><i class="b-flag__text">next</i></a></p></td>
 <td>{fighter_links(A, B)}</td><td></td><td></td>
</tr>
<tr class="b-fight-details__table-row" data-link="https://www.ufcstats.com/fight-details/{F1}">
 <td><p><a><i class="b-flag__text">win</i></a></p></td>
 <td>{fighter_links(A, B)}</td>
 <td>{p(1, 0)}</td><td>{p(45, 30)}</td><td>{p(0, 2)}</td><td>{p("--", "--")}</td>
 <td>{p(f'<a href="https://www.ufcstats.com/event-details/{EV}">Test Fight Night</a>', "Jul. 12, 2025")}</td>
 <td>{p("KO/TKO", "Punches")}</td><td>{p(2)}</td><td>{p("3:41")}</td>
</tr>
</tbody></table>
"""


def test_event_list():
    refs = uf.parse_event_list(EVENT_LIST)
    assert len(refs) == 1
    assert refs[0].id == EV
    assert refs[0].name == "Test Fight Night: One vs. Two"
    assert refs[0].date == date(2026, 12, 13)
    assert refs[0].location == "Las Vegas, Nevada, USA"


def test_event_detail():
    ev = uf.parse_event(EV, EVENT_DETAIL)
    assert ev.name == "Test Fight Night" and ev.date == date(2026, 12, 13)
    b1, b2 = ev.bouts
    assert (b1.a_id, b1.b_id, b1.outcome) == (A, B, "win")
    assert b1.title_fight and b1.weight_class == "Lightweight"
    assert (b1.method, b1.method_detail, b1.round, b1.time) == ("KO/TKO", "Punches", 2, "3:41")
    assert b2.outcome == "draw" and b2.weight_class == "Women's Flyweight"
    assert b2.method_detail is None


def test_fighter_detail():
    f = uf.parse_fighter(A, FIGHTER_DETAIL)
    assert f["name"] == "One Fighter" and f["nickname"] == "The Test"
    assert f["record"] == {"wins": 15, "losses": 3, "draws": 0, "no_contests": 1}
    assert f["height_cm"] == 177.8 and f["reach_cm"] == 182.9 and f["weight_kg"] == 70.3
    assert f["stance"] == "Southpaw" and f["date_of_birth"] == date(1995, 7, 12)
    assert f["career"]["sig_strike_accuracy"] == 0.51
    assert f["career"]["submissions_per_15"] == 0.5
    assert len(f["fights"]) == 1  # linha "next" reduzida é ignorada
    fl = f["fights"][0]
    assert fl["opponent_id"] == B and fl["event_id"] == EV and fl["date"] == date(2025, 7, 12)
    assert fl["sub_attempts"] is None  # "--" vira None, nunca 0


def test_missing_name_fails_loudly():
    with pytest.raises(uf.ParseError):
        uf.parse_fighter(A, "<html><body>layout novo</body></html>")


def test_rejects_bad_ids():
    with pytest.raises(uf.ParseError):
        uf.fighter_url("../../etc/passwd")


@pytest.mark.parametrize(("fn", "raw", "expected"), [
    (uf.parse_height_cm, "--", None),
    (uf.parse_height_cm, "6' 4\"", 193.0),
    (uf.parse_reach_cm, "80\"", 203.2),
    (uf.parse_fraction, "0%", 0.0),
    (uf.parse_date, "Sept. 3, 2022", date(2022, 9, 3)),
])
def test_unit_parsers(fn, raw, expected):
    assert fn(raw) == expected


def test_fraction_over_100_is_rejected():
    with pytest.raises(uf.ParseError):
        uf.parse_fraction("140%")


def test_browser_challenge_is_detected():
    page = "<html><title>Loading…</title><body>Checking your browser… This site requires JavaScript.</body></html>"
    with pytest.raises(uf.SourceBlockedError):
        uf.parse_event_list(page)
    with pytest.raises(uf.SourceBlockedError):
        uf.parse_fighter(A, page)


def test_event_list_without_table_fails_loudly():
    with pytest.raises(uf.ParseError):
        uf.parse_event_list("<html><body><p>novo layout</p></body></html>")
