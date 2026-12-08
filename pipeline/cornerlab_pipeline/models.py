"""Contrato de dados publicado. É a única coisa que o frontend recebe.

Regras:
- Ausência de dado é ``None`` e nunca vira ``0``.
- Percentuais são frações em [0, 1].
- Medidas em unidades métricas (cm, kg).
- Todo arquivo publicado carrega proveniência (fonte, URL, data de coleta).
"""

from __future__ import annotations

import datetime as dt
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_serializer,
    model_validator,
)

FighterId = str
ID_PATTERN = r"^[0-9a-f]{16}$"

Fraction = Field(default=None, ge=0, le=1)


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Provenance(Strict):
    source_id: Literal["ufcstats", "ufcstats_mirror", "wikipedia", "fixture"]
    source_url: str | None = None
    collected_at: dt.datetime
    content_sha256: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")


class Record(Strict):
    wins: int = Field(ge=0)
    losses: int = Field(ge=0)
    draws: int = Field(ge=0)
    no_contests: int = Field(default=0, ge=0)


class CareerStats(Strict):
    """Estatísticas de carreira no UFC conforme publicadas pela fonte."""

    sig_strikes_landed_per_min: float | None = Field(default=None, ge=0, le=60)
    sig_strike_accuracy: float | None = Fraction
    sig_strikes_absorbed_per_min: float | None = Field(default=None, ge=0, le=60)
    sig_strike_defense: float | None = Fraction
    takedowns_per_15: float | None = Field(default=None, ge=0, le=60)
    takedown_accuracy: float | None = Fraction
    takedown_defense: float | None = Fraction
    submissions_per_15: float | None = Field(default=None, ge=0, le=60)


class RoundLine(Strict):
    """Per-round observed stats from validated mirror rows; missing stays None."""

    round: int = Field(ge=1, le=5)
    sig_strikes: int | None = Field(default=None, ge=0)
    sig_strikes_against: int | None = Field(default=None, ge=0)
    sig_attempted: int | None = Field(default=None, ge=0)
    sig_attempted_against: int | None = Field(default=None, ge=0)
    takedowns: int | None = Field(default=None, ge=0)
    takedowns_against: int | None = Field(default=None, ge=0)
    takedowns_attempted: int | None = Field(default=None, ge=0)
    takedowns_attempted_against: int | None = Field(default=None, ge=0)
    knockdowns: int | None = Field(default=None, ge=0)
    knockdowns_against: int | None = Field(default=None, ge=0)
    submissions: int | None = Field(default=None, ge=0)
    submissions_against: int | None = Field(default=None, ge=0)
    control_seconds: int | None = Field(default=None, ge=0)
    control_seconds_against: int | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def valid_attempts(self) -> RoundLine:
        for prefix in ("sig", "takedowns"):
            for suffix in ("", "_against"):
                landed = getattr(self, prefix + ("_strikes" if prefix == "sig" else "") + suffix)
                attempted = getattr(self, prefix + "_attempted" + suffix)
                if landed is not None and attempted is not None and landed > attempted:
                    raise ValueError("conectados acima das tentativas")
        return self


class FightLine(Strict):
    """Uma luta do histórico do lutador, do ponto de vista dele."""

    fight_id: str = Field(pattern=ID_PATTERN)
    event_id: str | None = Field(default=None, pattern=ID_PATTERN)
    event_name: str
    date: dt.date | None = None
    opponent_id: str | None = Field(default=None, pattern=ID_PATTERN)
    opponent_name: str
    outcome: Literal["win", "loss", "draw", "nc", "upcoming"]
    method: str | None = None
    method_detail: str | None = None
    round: int | None = Field(default=None, ge=1, le=5)
    time: str | None = Field(default=None, pattern=r"^\d{1,2}:\d{2}$")
    knockdowns: int | None = Field(default=None, ge=0)
    knockdowns_against: int | None = Field(default=None, ge=0)
    sig_strikes: int | None = Field(default=None, ge=0)
    sig_strikes_against: int | None = Field(default=None, ge=0)
    takedowns: int | None = Field(default=None, ge=0)
    takedowns_against: int | None = Field(default=None, ge=0)
    sub_attempts: int | None = Field(default=None, ge=0)
    sub_attempts_against: int | None = Field(default=None, ge=0)
    rounds: list[RoundLine] = Field(default_factory=list)

    @field_validator("rounds")
    @classmethod
    def unique_rounds(cls, value: list[RoundLine]) -> list[RoundLine]:
        numbers = [r.round for r in value]
        if len(numbers) != len(set(numbers)):
            raise ValueError("round duplicado no histórico")
        return value

    @model_serializer(mode="wrap")
    def serialize_rounds_if_available(self, handler):
        # Keep existing signed fixtures and historical profiles byte-compatible.
        # Only serialize the new field when verified round rows are present.
        data = handler(self)
        if not data.get("rounds"):
            data.pop("rounds", None)
        return data


class Derived(Strict):
    """Indicadores calculados pelo CornerLab Engine (ver docs/methodology.md)."""

    ufc_fights: int = Field(ge=0)
    ufc_wins: int = Field(ge=0)
    ufc_losses: int = Field(ge=0)
    finish_rate: float | None = Fraction
    finished_rate: float | None = Fraction
    striking_differential: float | None = None
    recent_form: list[Literal["win", "loss", "draw", "nc"]] = Field(default_factory=list)
    avg_final_round: float | None = Field(default=None, ge=1, le=5)


class FighterSummary(Strict):
    id: FighterId = Field(pattern=ID_PATTERN)
    name: str = Field(min_length=1, max_length=120)
    nickname: str | None = Field(default=None, max_length=120)
    record: Record
    # "ufc": cartel calculado só com lutas no UFC; "professional": cartel de carreira da fonte.
    record_scope: Literal["professional", "ufc"] = "professional"
    last_fight_date: dt.date | None = None
    weight_class: str | None = None
    height_cm: float | None = Field(default=None, ge=140, le=230)
    reach_cm: float | None = Field(default=None, ge=130, le=240)
    stance: str | None = None
    date_of_birth: dt.date | None = None


class FighterProfile(FighterSummary):
    weight_kg: float | None = Field(default=None, ge=45, le=180)
    career: CareerStats
    fights: list[FightLine]
    derived: Derived
    provenance: Provenance

    @field_validator("fights")
    @classmethod
    def unique_fights(cls, v: list[FightLine]) -> list[FightLine]:
        ids = [f.fight_id for f in v]
        if len(ids) != len(set(ids)):
            raise ValueError("lutas duplicadas no histórico")
        return v

    def summary(self) -> FighterSummary:
        return FighterSummary(**self.model_dump(include=set(FighterSummary.model_fields)))


class BoutResult(Strict):
    winner_id: str | None = Field(default=None, pattern=ID_PATTERN)
    outcome: Literal["win", "draw", "nc"]
    method: str | None = None
    method_detail: str | None = None
    round: int | None = Field(default=None, ge=1, le=5)
    time: str | None = Field(default=None, pattern=r"^\d{1,2}:\d{2}$")


class SourceRef(Strict):
    label: str = Field(max_length=80)
    url: str = Field(pattern=r"^https://")


class Bout(Strict):
    id: str = Field(pattern=ID_PATTERN)
    order: int = Field(ge=0)
    weight_class: str | None = None
    title_fight: bool = False
    # A ordem A/B segue a fonte. Não representa o corner oficial (vermelho/azul):
    # em eventos concluídos o UFCStats lista o vencedor primeiro.
    # Em lutas anunciadas, o id é None quando o lutador não foi identificado na base.
    a_id: str | None = Field(default=None, pattern=ID_PATTERN)
    a_name: str
    b_id: str | None = Field(default=None, pattern=ID_PATTERN)
    b_name: str
    result: BoutResult | None = None
    segment: str | None = Field(default=None, max_length=80)
    note: str | None = Field(default=None, max_length=400)
    sources: list[SourceRef] = Field(default_factory=list)

    @model_validator(mode="after")
    def winner_in_bout(self) -> Bout:
        if self.a_id is not None and self.a_id == self.b_id:
            raise ValueError("luta com o mesmo lutador nos dois lados")
        if self.result is not None and (self.a_id is None or self.b_id is None):
            raise ValueError("luta concluída precisa dos dois lutadores identificados")
        w = self.result.winner_id if self.result else None
        if w is not None and w not in (self.a_id, self.b_id):
            raise ValueError("vencedor não pertence à luta")
        return self


class Event(Strict):
    id: str = Field(pattern=ID_PATTERN)
    name: str
    date: dt.date | None = None
    location: str | None = None
    status: Literal["upcoming", "completed"]
    bouts: list[Bout]
    provenance: Provenance

    @field_validator("bouts")
    @classmethod
    def unique_bouts(cls, v: list[Bout]) -> list[Bout]:
        ids = [b.id for b in v]
        if len(ids) != len(set(ids)):
            raise ValueError("lutas duplicadas no evento")
        return v


class MainBout(Strict):
    a_id: str | None = Field(default=None, pattern=ID_PATTERN)
    a_name: str
    b_id: str | None = Field(default=None, pattern=ID_PATTERN)
    b_name: str
    weight_class: str | None = None
    title_fight: bool = False
    result: BoutResult | None = None


class EventSummary(Strict):
    """Linha do índice de eventos (events.json). O evento completo fica em events/<id>.json."""

    id: str = Field(pattern=ID_PATTERN)
    name: str
    date: dt.date | None = None
    location: str | None = None
    status: Literal["upcoming", "completed"]
    bout_count: int = Field(ge=0)
    main: MainBout | None = None

    @classmethod
    def of(cls, ev: Event) -> EventSummary:
        b = ev.bouts[0] if ev.bouts else None
        main = None
        if b:
            main = MainBout(a_id=b.a_id, a_name=b.a_name, b_id=b.b_id, b_name=b.b_name,
                            weight_class=b.weight_class, title_fight=b.title_fight,
                            result=b.result)
        return cls(id=ev.id, name=ev.name, date=ev.date, location=ev.location,
                   status=ev.status, bout_count=len(ev.bouts), main=main)


class SourceInfo(Strict):
    id: str
    name: str
    url: str
    usage_notes: str


class Manifest(Strict):
    schema_version: str
    generated_at: dt.datetime
    is_fixture: bool
    sources: list[SourceInfo]
    counts: dict[str, int]
    files: dict[str, str]  # caminho relativo -> sha256
    quarantined: list[str] = Field(default_factory=list)
    source_revision: str | None = None
