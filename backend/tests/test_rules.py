from datetime import date

import pytest

from accountable import rules

TODAY = date(2026, 11, 27)


@pytest.mark.parametrize(
    "stage,prob",
    [
        ("new", 10),
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
    ],
)
def test_usual_probability_for_each_stage(stage, prob):
    assert rules.STAGE_PROBABILITY[stage] == prob


def test_stage_change_takes_new_stage_probability():
    deal = {"stage": "proposal", "probability": 40, "close_date": None}
    changes = rules.apply_stage_change(deal, "negotiation", TODAY)
    assert changes["probability"] == 75
    assert changes["stage"] == "negotiation"


def test_probability_given_in_same_edit_wins_over_stage_default():
    deal = {"stage": "proposal", "probability": 50, "close_date": None}
    changes = rules.apply_stage_change(deal, "negotiation", TODAY, probability=60)
    assert changes["probability"] == 60


def test_hand_set_probability_is_replaced_at_next_stage_change():
    deal = {"stage": "proposal", "probability": 33, "close_date": None}
    assert rules.apply_stage_change(deal, "qualified", TODAY)["probability"] == 25


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_moving_to_won_or_lost_sets_close_date_to_today(stage):
    deal = {"stage": "negotiation", "probability": 75, "close_date": date(2027, 1, 5)}
    assert rules.apply_stage_change(deal, stage, TODAY)["close_date"] == TODAY


def test_leaving_won_keeps_close_date():
    deal = {"stage": "won", "probability": 100, "close_date": date(2026, 10, 1)}
    changes = rules.apply_stage_change(deal, "negotiation", TODAY)
    assert "close_date" not in changes
    assert changes["probability"] == 75


def test_same_stage_is_not_a_change():
    deal = {"stage": "proposal", "probability": 50, "close_date": None}
    assert rules.apply_stage_change(deal, "proposal", TODAY) == {}


def test_same_stage_with_probability_only_updates_probability():
    deal = {"stage": "proposal", "probability": 50, "close_date": None}
    assert rules.apply_stage_change(deal, "proposal", TODAY, probability=55) == {
        "probability": 55
    }


def test_stage_change_text():
    assert (
        rules.stage_change_text("proposal", "negotiation")
        == "Moved from Proposal to Negotiation"
    )


@pytest.mark.parametrize(
    "stage,close,late",
    [
        ("proposal", date(2026, 11, 26), True),
        ("proposal", TODAY, False),
        ("proposal", date(2026, 12, 1), False),
        ("proposal", None, False),
        ("won", date(2026, 11, 1), False),
        ("lost", date(2026, 11, 1), False),
    ],
)
def test_is_late(stage, close, late):
    assert rules.is_late(stage, close, TODAY) is late


@pytest.mark.parametrize(
    "value,prob,expected",
    [(10000, 25, 2500), (0, 50, 0), (101, 50, 51), (12345, 10, 1235), (999, 0, 0)],
)
def test_expected_revenue_rounds_to_whole_dollars(value, prob, expected):
    assert rules.expected_revenue(value, prob) == expected


@pytest.mark.parametrize(
    "prev,nxt,expected",
    [(None, None, 0.0), (None, 4.0, 3.0), (2.0, None, 3.0), (1.0, 2.0, 1.5)],
)
def test_position_between(prev, nxt, expected):
    assert rules.position_between(prev, nxt) == expected


def test_needs_renumber_when_gap_is_tiny():
    assert rules.needs_renumber(1.0, 1.0 + 1e-7)
    assert not rules.needs_renumber(1.0, 1.5)
    assert not rules.needs_renumber(None, 1.0)
