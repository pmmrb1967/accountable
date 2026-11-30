import pytest
from conftest import TODAY


@pytest.fixture
def data(api):
    c = api.contact(name="Ann")
    api.deal(name="n1", value=10000, stage="new")
    api.deal(name="p1", value=20000, stage="proposal", close_date="2026-11-01")  # late
    api.deal(name="g1", value=40000, stage="negotiation")
    api.deal(name="w-now", value=5000, stage="won", close_date="2026-11-03")
    api.deal(name="w-may", value=8000, stage="won", close_date="2026-05-15")
    api.deal(
        name="w-old", value=99000, stage="won", close_date="2025-11-30"
    )  # outside the 12 months
    api.deal(name="lost", value=7000, stage="lost", close_date="2026-10-01")
    api.activity(contact_id=c["id"], description="overdue", follow_up_date="2026-11-20")
    api.activity(contact_id=c["id"], description="today", follow_up_date=TODAY)
    api.activity(contact_id=c["id"], description="soon", follow_up_date="2026-12-11")
    api.activity(contact_id=c["id"], description="too far", follow_up_date="2026-12-12")
    api.activity(
        contact_id=c["id"], description="done", follow_up_date="2026-11-01", done=True
    )
    return c


def test_tiles(api, data):
    tiles = api.get("/api/dashboard")["tiles"]
    assert tiles == {
        "open_value": 70000,
        "open_count": 3,
        "expected_revenue": 1000 + 10000 + 30000,
        "won_this_month_value": 5000,
        "won_this_month_count": 1,
        "overdue_follow_ups": 1,
        "due_today_follow_ups": 1,
        "late_deals": 1,
    }


def test_twelve_months_ending_with_current(api, data):
    months = api.get("/api/dashboard")["months"]
    assert months[0]["month"] == "2025-12"
    assert months[-1]["month"] == "2026-11"
    assert len(months) == 12
    by_month = {m["month"]: (m["won_count"], m["won_value"]) for m in months}
    assert by_month["2026-11"] == (1, 5000)
    assert by_month["2026-05"] == (1, 8000)
    assert by_month["2026-01"] == (0, 0)
    assert months[-1]["label"] == "Nov"


def test_funnel_is_cumulative_and_leaves_out_lost(api, data):
    funnel = api.get("/api/dashboard")["funnel"]
    won_total = 5000 + 8000 + 99000
    assert [f["stage"] for f in funnel] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
    ]
    values = {f["stage"]: f["value"] for f in funnel}
    assert values["won"] == won_total
    assert values["negotiation"] == won_total + 40000
    assert values["proposal"] == won_total + 40000 + 20000
    assert values["qualified"] == values["proposal"]
    assert values["new"] == values["proposal"] + 10000
    assert {f["stage"]: f["count"] for f in funnel}["new"] == 6


def test_stage_totals(api, data):
    stages = {s["stage"]: s for s in api.get("/api/dashboard")["stages"]}
    assert stages["negotiation"] == {
        "stage": "negotiation",
        "count": 1,
        "value": 40000,
        "expected_revenue": 30000,
    }
    assert stages["qualified"]["count"] == 0
    assert stages["lost"]["value"] == 7000


def test_follow_ups_grouped(api, data):
    groups = api.get("/api/dashboard")["follow_ups"]
    assert [a["description"] for a in groups["overdue"]] == ["overdue"]
    assert [a["description"] for a in groups["today"]] == ["today"]
    assert [a["description"] for a in groups["soon"]] == ["soon"]


def test_recent_activity_is_ten_newest_including_stage_changes(api, data):
    d = api.deal(name="mover")
    api.patch(f"/api/deals/{d['id']}", {"stage": "qualified"})
    recent = api.get("/api/dashboard")["recent"]
    assert len(recent) <= 10
    assert recent[0]["description"] == "Moved from New to Qualified"


def test_marking_deal_won_changes_figures(api, data):
    before = api.get("/api/dashboard")
    g1 = next(d for d in api.get("/api/deals") if d["name"] == "g1")
    api.patch(f"/api/deals/{g1['id']}", {"stage": "won"})
    after = api.get("/api/dashboard")
    assert (
        after["tiles"]["won_this_month_value"]
        == before["tiles"]["won_this_month_value"] + 40000
    )
    assert after["tiles"]["open_count"] == before["tiles"]["open_count"] - 1
    assert after["months"][-1]["won_count"] == 2


def test_new_follow_up_and_mark_done(api, data):
    a = api.activity(
        contact_id=data["id"], description="new one", follow_up_date="2026-11-30"
    )
    assert "new one" in [
        x["description"] for x in api.get("/api/dashboard")["follow_ups"]["soon"]
    ]
    api.patch(f"/api/activities/{a['id']}", {"done": True})
    assert "new one" not in [
        x["description"] for x in api.get("/api/dashboard")["follow_ups"]["soon"]
    ]
