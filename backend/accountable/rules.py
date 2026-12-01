"""Business rules for deals: stages, probabilities, lateness, board positions."""

from datetime import date
from typing import Any

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")
STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
STAGE_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

CONTACT_STATUSES = ("lead", "qualified", "customer")
USER_ACTIVITY_TYPES = ("note", "call", "email")
STAGE_CHANGE = "stage_change"

RENUMBER_GAP = 1e-6


def apply_stage_change(
    deal: dict[str, Any], new_stage: str, today: date, probability: int | None = None
) -> dict[str, Any]:
    """The field changes a stage change makes (spec R33, R34, concern 7).

    A probability given in the same edit wins over the stage's usual one.
    Returns {} when nothing changes.
    """
    if new_stage == deal["stage"]:
        if probability is not None and probability != deal["probability"]:
            return {"probability": probability}
        return {}
    changes: dict[str, Any] = {
        "stage": new_stage,
        "probability": STAGE_PROBABILITY[new_stage]
        if probability is None
        else probability,
    }
    if new_stage in CLOSED_STAGES:
        changes["close_date"] = today
    return changes


def stage_change_text(from_stage: str, to_stage: str) -> str:
    return f"Moved from {STAGE_LABELS[from_stage]} to {STAGE_LABELS[to_stage]}"


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """Open and its expected close date is before today (R35)."""
    return stage in OPEN_STAGES and close_date is not None and close_date < today


def expected_revenue(value: int, probability: int) -> int:
    """Value x probability / 100, rounded half up to whole dollars (R36)."""
    return (value * probability + 50) // 100


def position_between(prev: float | None, nxt: float | None) -> float:
    """A board position between the card above (prev) and the card below (nxt)."""
    if prev is not None and nxt is not None:
        return (prev + nxt) / 2
    if prev is not None:
        return prev + 1.0
    if nxt is not None:
        return nxt - 1.0
    return 0.0


def needs_renumber(prev: float | None, nxt: float | None) -> bool:
    return prev is not None and nxt is not None and nxt - prev < RENUMBER_GAP
