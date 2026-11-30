from collections import Counter
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from accountable import db, rules, seed
from accountable.main import create_app

TODAY = date(2026, 11, 27)


@pytest.fixture
def engine(tmp_path):
    engine = db.make_engine(tmp_path / "seed.db")
    seed.reset(engine, TODAY)
    return engine


def rows(engine, table):
    with engine.connect() as conn:
        return [dict(r._mapping) for r in conn.execute(select(table))]


def test_organizations_across_industries(engine):
    orgs = rows(engine, db.organizations)
    assert 10 <= len(orgs) <= 16
    assert len({o["industry"] for o in orgs}) >= 6
    assert all(o["website"].endswith(".example") for o in orgs)


def test_contacts_at_every_status_some_without_organization(engine):
    contacts = rows(engine, db.contacts)
    assert 35 <= len(contacts) <= 45
    assert set(Counter(c["status"] for c in contacts)) == {
        "lead",
        "qualified",
        "customer",
    }
    assert any(c["organization_id"] is None for c in contacts)
    assert all(c["email"].endswith(".example") for c in contacts if c["email"])


def test_deals_at_every_stage_with_the_right_shape(engine):
    deals = rows(engine, db.deals)
    assert 40 <= len(deals) <= 50
    stages = Counter(d["stage"] for d in deals)
    assert set(stages) == set(rules.STAGES)
    assert stages["won"] >= 15
    assert 4 <= stages["lost"] <= 8
    late = [d for d in deals if rules.is_late(d["stage"], d["close_date"], TODAY)]
    assert 3 <= len(late) <= 4
    open_future = [
        d
        for d in deals
        if d["stage"] in rules.OPEN_STAGES
        and d["close_date"]
        and d["close_date"] >= TODAY
    ]
    assert all(d["close_date"] <= TODAY + timedelta(days=125) for d in open_future)
    assert all(2000 <= d["value"] <= 180000 for d in deals)
    assert all(d["probability"] == rules.STAGE_PROBABILITY[d["stage"]] for d in deals)


def test_wins_spread_over_last_twelve_months(engine):
    won = [d for d in rows(engine, db.deals) if d["stage"] == "won"]
    months = {(d["close_date"].year, d["close_date"].month) for d in won}
    assert len(months) >= 10
    assert all(TODAY - timedelta(days=366) < d["close_date"] <= TODAY for d in won)


def test_follow_ups_overdue_today_and_soon(engine):
    acts = rows(engine, db.activities)
    open_follow_ups = [a for a in acts if a["follow_up_date"] and not a["done"]]
    assert 8 <= len(open_follow_ups) <= 12
    assert any(a["follow_up_date"] < TODAY for a in open_follow_ups)
    assert any(
        TODAY < a["follow_up_date"] <= TODAY + timedelta(days=14)
        for a in open_follow_ups
    )
    assert any(a["follow_up_date"] and a["done"] for a in acts)
    assert {a["type"] for a in acts} == {"note", "call", "email", "stage_change"}
    assert all(a["occurred_at"].date() <= TODAY for a in acts)


def test_stage_history_matches_current_stage(engine):
    deals = {d["id"]: d for d in rows(engine, db.deals)}
    changes = sorted(
        (a for a in rows(engine, db.activities) if a["type"] == "stage_change"),
        key=lambda a: (a["occurred_at"], a["id"]),
    )
    last = {}
    for a in changes:
        assert a["contact_id"] is None
        last[a["deal_id"]] = a["to_stage"]
    for deal_id, stage in last.items():
        assert deals[deal_id]["stage"] == stage
    assert all(deal_id in last for deal_id, d in deals.items() if d["stage"] != "new")


def test_activities_on_deals_are_linked_to_main_contact(engine):
    deals = {d["id"]: d for d in rows(engine, db.deals)}
    for a in rows(engine, db.activities):
        if a["type"] != "stage_change" and a["deal_id"]:
            assert a["contact_id"] == deals[a["deal_id"]]["contact_id"]


def test_reset_wipes_changes(engine):
    with engine.begin() as conn:
        conn.execute(db.organizations.insert().values(name="Added later"))
    seed.reset(engine, TODAY)
    assert "Added later" not in {o["name"] for o in rows(engine, db.organizations)}


def test_app_seeds_an_empty_database_on_start(tmp_path):
    with TestClient(create_app(db_path=tmp_path / "new.db")) as client:
        assert len(client.get("/api/organizations").json()) >= 10


def test_app_does_not_reseed_existing_data(tmp_path):
    path = tmp_path / "kept.db"
    with TestClient(create_app(db_path=path)) as client:
        org = client.get("/api/organizations").json()[0]
        client.delete(f"/api/organizations/{org['id']}")
        count = len(client.get("/api/organizations").json())
    with TestClient(create_app(db_path=path)) as client:
        assert len(client.get("/api/organizations").json()) == count


def test_app_does_not_reseed_after_everything_is_deleted(tmp_path):
    path = tmp_path / "emptied.db"
    with TestClient(create_app(db_path=path)) as client:
        for org in client.get("/api/organizations").json():
            client.delete(f"/api/organizations/{org['id']}")
    with TestClient(create_app(db_path=path)) as client:
        assert client.get("/api/organizations").json() == []
