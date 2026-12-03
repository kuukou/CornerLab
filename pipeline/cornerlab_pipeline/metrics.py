"""CornerLab Engine — indicadores descritivos (fase 1).

Cada função é pura, documentada em docs/methodology.md e devolve ``None``
quando não há amostra suficiente. Nada aqui é previsão.
"""

from __future__ import annotations

from datetime import date
from statistics import fmean

COMPLETED = ("win", "loss", "draw", "nc")


def is_finish(method: str | None) -> bool:
    if not method:
        return False
    m = method.upper()
    return m.startswith("KO/TKO") or m.startswith("SUB") or m.startswith("TKO")


def completed_fights(fights: list[dict]) -> list[dict]:
    done = [f for f in fights if f["outcome"] in COMPLETED]
    return sorted(done, key=lambda f: f.get("date") or date.min, reverse=True)


def ratio(num: int, den: int) -> float | None:
    return None if den == 0 else round(num / den, 4)


def derive(fighter: dict) -> dict:
    fights = completed_fights(fighter["fights"])
    wins = [f for f in fights if f["outcome"] == "win"]
    losses = [f for f in fights if f["outcome"] == "loss"]
    career = fighter.get("career", {})
    slpm = career.get("sig_strikes_landed_per_min")
    sapm = career.get("sig_strikes_absorbed_per_min")
    # Ambos 0.0 com nenhuma luta concluída = a fonte ainda não tem amostra.
    has_sample = len(fights) > 0
    diff = (round(slpm - sapm, 2) if has_sample and slpm is not None and sapm is not None
            else None)
    rounds = [f["round"] for f in fights if f.get("round")]
    return {
        "ufc_fights": len(fights),
        "ufc_wins": len(wins),
        "ufc_losses": len(losses),
        "finish_rate": ratio(sum(is_finish(f.get("method")) for f in wins), len(wins)),
        "finished_rate": ratio(sum(is_finish(f.get("method")) for f in losses), len(losses)),
        "striking_differential": diff,
        "recent_form": [f["outcome"] for f in fights[:5]],
        "avg_final_round": round(fmean(rounds), 2) if rounds else None,
    }


def neutralize_empty_career(fighter: dict) -> dict:
    """O UFCStats mostra 0.00/0% para estreantes. Sem luta concluída isso é ausência,
    não zero — convertemos para None para não induzir comparação falsa."""
    if completed_fights(fighter["fights"]):
        return fighter
    fighter = dict(fighter)
    fighter["career"] = {k: None for k in fighter.get("career", {})}
    return fighter
