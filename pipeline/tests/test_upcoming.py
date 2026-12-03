"""Cards futuros: parser da Wikipédia (wikitext SINTÉTICO no formato das páginas de evento),
camada de confirmações e ligação com o banco."""

from datetime import date

import pytest

from cornerlab_pipeline.sources.wikipedia import (
    WikiFormatError,
    parse_date,
    parse_event,
    parse_scheduled_rows,
    parse_scheduled_titles,
    strip_wiki,
)
from cornerlab_pipeline.upcoming import (
    ConfirmationError,
    build,
    load_aliases,
    load_confirmations,
    norm,
)

EVENT = """{{Infobox MMA event
| name = UFC Fight Night: Adesanya vs. Magomedov
| image =
| date = {{Start date|2026|12|5}}
| venue = [[anb Arena]]
| city = [[Riyadh]], [[Saudi Arabia]]
}}
'''UFC Fight Night 295''' is an upcoming event.<ref>{{cite web|title=x}}</ref>

==Fight card==
{{MMAevent card|Main card ([[Paramount+]])}}
{{MMAevent bout|Middleweight|[[Israel Adesanya]]|vs.|[[Shara Magomedov|Sharabutdin Magomedov]]| | | |}}
{{MMAevent bout|Welterweight|{{flagicon|RUS}} [[Islam Dulatov]]|vs.|[[Levan Chokheli]]| | | |<ref>x</ref>}}
{{MMAevent card|Preliminary card}}
{{MMAevent bout|Flyweight|[[Bruno Silva (fighter, born 1989)|Bruno Gustavo da Silva]]|vs.|Jafel Filho| | | |Catchweight bout}}
{{MMAevent bout|Light Heavyweight|Ivan Gnizditskiy|vs.|Uran Satybaldiev| | | |}}
{{MMAevent end}}
"""

LIST = """== Past events ==
{| class="wikitable"
|-
|[[UFC Fight Night 294|UFC Fight Night: Prochazka vs. Stirling]]
|}

== Scheduled events ==
{| class="wikitable sortable"
! Event !! Date !! Venue !! Location
|-
|[[UFC Fight Night 295|UFC Fight Night: Adesanya vs. Magomedov]]
|{{dts|Dec 5, 2026}}
|[[anb Arena]]
|[[Riyadh]], [[Saudi Arabia]]
|-
|[[UFC 333]]
|{{dts|Dec 12, 2026}}
|[[T-Mobile Arena]]
|[[Paradise, Nevada|Las Vegas]]
|}

== See also ==
* [[List of UFC champions]]
"""


def test_strip_wiki():
    assert strip_wiki("[[Shara Magomedov|Sharabutdin Magomedov]]") == "Sharabutdin Magomedov"
    assert strip_wiki("{{flagicon|RUS}} [[Islam Dulatov]] (c)") == "Islam Dulatov"
    assert strip_wiki("Main card ([[Paramount+]])") == "Main card (Paramount+)"


def test_parse_dates():
    assert parse_date("{{Start date|2026|12|5}}") == date(2026, 12, 5)
    assert parse_date("December 5, 2026") == date(2026, 12, 5)
    assert parse_date("5 December 2026") == date(2026, 12, 5)
    assert parse_date("") is None
    assert parse_date("{{dts|Mar 6, 2027}}") == date(2027, 3, 6)
    assert parse_date("Feb. 20, 2027") == date(2027, 2, 20)
    assert parse_date("{{dts|format=mdy|2027|3|6}}") == date(2027, 3, 6)
    assert parse_date("{{dts|2027|Mar|6}}") == date(2027, 3, 6)  # formato real visto na lista
    assert parse_date("{{dts|2027|February|20}}") == date(2027, 2, 20)
    assert parse_date("{{dts|2027|03|06|abbr=on}}") == date(2027, 3, 6)
    assert parse_date("March 6, 2027<ref>{{cite web|date=May 1, 2020}}</ref>") == date(2027, 3, 6)


LIST_ROWS = """== Scheduled events ==
{| class="wikitable sortable"
! Event !! Date !! Venue !! Location !! Ref.
|-
|UFC Fight Night 300
|{{dts|Mar 6, 2027}}
|[[Meta Apex]]
|[[Las Vegas, Nevada|Las Vegas]], Nevada, U.S.
|<ref>x</ref>
|-
|[[UFC 337]]
|Feb 20, 2027
|[[Kia Center]]
|[[Orlando, Florida|Orlando]], Florida, U.S.
|
|-
|[[UFC Fight Night 295|UFC Fight Night: Adesanya vs. Kopylov]] || {{dts|2026|12|05}} || [[anb Arena]] || [[Riyadh]], Saudi Arabia ||
|}
"""


def test_scheduled_rows_include_events_without_page():
    rows = parse_scheduled_rows(LIST_ROWS)
    assert [(r.name, r.title, r.date) for r in rows] == [
        ("UFC Fight Night 300", None, date(2027, 3, 6)),
        ("UFC 337", "UFC 337", date(2027, 2, 20)),
        ("UFC Fight Night: Adesanya vs. Kopylov", "UFC Fight Night 295", date(2026, 12, 5)),
    ]
    assert rows[0].venue == "Meta Apex" and rows[0].location == "Las Vegas, Nevada, U.S."


def test_event_without_card_is_kept():
    from cornerlab_pipeline.sources.wikipedia import WikiEvent

    tba = WikiEvent(title="List of UFC events#UFC Fight Night 300", revid=1, name="UFC Fight Night 300",
                    date=date(2027, 3, 6), venue="Meta Apex", city="Las Vegas")
    ev = build([tba], [], {}, NAMES)[0]
    assert ev.bouts == [] and ev.source_url.endswith("List_of_UFC_events#Scheduled_events")


def test_scheduled_titles():
    assert parse_scheduled_titles(LIST) == ["UFC Fight Night 295", "UFC 333"]
    with pytest.raises(WikiFormatError):
        parse_scheduled_titles("== Past events ==\n")


def test_parse_event_card():
    ev = parse_event("UFC Fight Night 295", EVENT, 123)
    assert ev.name == "UFC Fight Night: Adesanya vs. Magomedov"
    assert ev.date == date(2026, 12, 5) and ev.city == "Riyadh, Saudi Arabia"
    assert [(b.a_name, b.b_name) for b in ev.bouts] == [
        ("Israel Adesanya", "Sharabutdin Magomedov"),
        ("Islam Dulatov", "Levan Chokheli"),
        ("Bruno Gustavo da Silva", "Jafel Filho"),
        ("Ivan Gnizditskiy", "Uran Satybaldiev"),
    ]
    assert ev.bouts[0].segment == "Main card (Paramount+)"
    assert ev.bouts[2].segment == "Preliminary card" and ev.bouts[2].note == "Catchweight bout"
    assert not ev.completed


def test_completed_event_is_flagged():
    done = EVENT.replace("|vs.|", "|def.|", 1)
    assert parse_event("x", done).completed


def write(tmp_path, name, text):
    p = tmp_path / name
    p.write_text(text, encoding="utf-8")
    return p


CONF_HEADER = "evento,acao,lutador_a,lutador_b,substitui,categoria,observacao,fontes,data_confirmacao\n"
ADESANYA, KOPYLOV, SHARA, DULATOV, CHOKHELI, BRUNO, JAFEL, SATY = (
    "1" * 16, "2" * 16, "3" * 16, "4" * 16, "5" * 16, "6" * 16, "7" * 16, "8" * 16)
NAMES = {norm(n): [i] for n, i in [
    ("Israel Adesanya", ADESANYA), ("Roman Kopylov", KOPYLOV), ("Shara Magomedov", SHARA),
    ("Islam Dulatov", DULATOV), ("Levan Chokheli", CHOKHELI), ("Jafel Filho", JAFEL),
    ("Uran Satybaldiev", SATY)]}
NAMES[norm("Bruno Silva")] = [BRUNO, "9" * 16]  # homônimos


def test_confirmation_replaces_and_links(tmp_path):
    conf = load_confirmations(write(tmp_path, "c.csv", CONF_HEADER +
        'UFC Fight Night 295,substituir,Israel Adesanya,Roman Kopylov,Sharabutdin Magomedov,,"Troca de última hora",'
        "https://example.com/noticia,2026-12-03\n"))
    aliases = load_aliases(write(tmp_path, "a.csv",
        "nome_fonte,fighter_id,nome_na_base,fonte,observacao\n"
        f"Bruno Gustavo da Silva,{BRUNO},Bruno Silva,https://www.ufcstats.com/x,peso-mosca\n"))
    ev = build([parse_event("UFC Fight Night 295", EVENT)], conf, aliases, NAMES)[0]
    main = ev.bouts[0]
    assert (main.a_name, main.b_name) == ("Israel Adesanya", "Roman Kopylov")
    assert (main.a_id, main.b_id) == (ADESANYA, KOPYLOV)
    assert main.note == "Troca de última hora"
    assert ev.name == "UFC Fight Night: Adesanya vs. Kopylov"
    assert [s.label for s in main.sources] == ["example.com", "Wikipédia"]
    assert ev.bouts[2].a_id == BRUNO  # resolvido pelo apelido registrado, não por palpite
    assert ev.bouts[3].a_id is None and ev.bouts[3].b_id == SATY  # sem dados na base
    assert ev.date == date(2026, 12, 5) and ev.location == "anb Arena, Riyadh, Saudi Arabia"


def test_ambiguous_name_is_not_linked_without_alias():
    ev = build([parse_event("UFC Fight Night 295", EVENT.replace("Bruno Gustavo da Silva", "Bruno Silva"))],
               [], {}, NAMES)[0]
    assert ev.bouts[2].a_id is None


def test_confirmation_requires_https_source(tmp_path):
    with pytest.raises(ConfirmationError):
        load_confirmations(write(tmp_path, "c.csv", CONF_HEADER +
            "UFC Fight Night 295,remover,A,B,,,,http://inseguro.com,2026-12-03\n"))
    with pytest.raises(ConfirmationError):
        load_confirmations(write(tmp_path, "c.csv", CONF_HEADER +
            "UFC Fight Night 295,apagar-tudo,A,B,,,,https://ok.com,2026-12-03\n"))


def test_remove_and_add(tmp_path):
    conf = load_confirmations(write(tmp_path, "c.csv", CONF_HEADER +
        "UFC Fight Night 295,remover,Islam Dulatov,Levan Chokheli,,,,https://a.com/1,2026-12-02\n"
        "UFC Fight Night 295,adicionar,Ion Cutelaba,Magomed Tuchalov,,Light Heavyweight,,https://a.com/2,2026-12-02\n"))
    ev = build([parse_event("UFC Fight Night 295", EVENT)], conf, {}, NAMES)[0]
    pairs = [(b.a_name, b.b_name) for b in ev.bouts]
    assert ("Islam Dulatov", "Levan Chokheli") not in pairs
    assert pairs[-1] == ("Ion Cutelaba", "Magomed Tuchalov")
    assert [b.order for b in ev.bouts] == list(range(len(ev.bouts)))


def test_repository_files_are_valid():
    from pathlib import Path

    root = Path(__file__).resolve().parents[2] / "data" / "upcoming"
    assert load_confirmations(root / "confirmations.csv")
    assert len(load_aliases(root / "aliases.csv")) >= 1


def test_http_headers_are_ascii():
    from cornerlab_pipeline.config import HttpPolicy
    from cornerlab_pipeline.sources.wikipedia import WIKI_POLICY

    for policy in (WIKI_POLICY, HttpPolicy()):
        policy.user_agent.encode("ascii")  # cabeçalhos HTTP só aceitam ASCII


def test_event_numbers_are_not_ignored(tmp_path):
    """'UFC Fight Night 295' não pode casar com outro Fight Night (números importam)."""
    other = parse_event("UFC Fight Night 296", EVENT.replace("Adesanya vs. Magomedov", "Outro vs. Evento"))
    conf = load_confirmations(write(tmp_path, "c.csv", CONF_HEADER +
        "UFC Fight Night 295,adicionar,Ion Cutelaba,Magomed Tuchalov,,,,https://a.com/2,2026-12-02\n"))
    evs = build([other, parse_event("UFC Fight Night 295", EVENT)], conf, {}, NAMES)
    ev296 = next(e for e in evs if "Outro" in e.name)
    assert all(b.a_name != "Ion Cutelaba" for b in ev296.bouts)


def test_note_finds_renamed_event_by_bout(tmp_path):
    """Página renomeada após a troca: a confirmação acha o evento pela própria luta."""
    renamed = EVENT.replace("Adesanya vs. Magomedov", "Adesanya vs. Kopylov").replace(
        "[[Shara Magomedov|Sharabutdin Magomedov]]", "[[Roman Kopylov]]")
    conf = load_confirmations(write(tmp_path, "c.csv", CONF_HEADER +
        'UFC Fight Night 295,nota,Israel Adesanya,Roman Kopylov,,,"Peso combinado em discussão",https://a.com/n,2026-12-03\n'))
    ev = build([parse_event("UFC Fight Night: Adesanya vs. Kopylov", renamed)], conf, {}, NAMES)[0]
    assert ev.bouts[0].note == "Peso combinado em discussão"
