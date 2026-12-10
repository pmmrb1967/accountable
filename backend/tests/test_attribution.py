"""Who added and last changed each record and activity (R69, R80, R81, R85)."""

from datetime import date

from conftest import TODAY, Api, signed_in
from fastapi.testclient import TestClient
from sqlalchemy import update

from accountable import auth, db, seed


def added_and_changed(record: dict) -> tuple:
    return record["created_by_name"], record["updated_by_name"]


def test_a_new_record_names_who_added_it_and_no_change(api):
    assert added_and_changed(api.org()) == ("Sam Rivera", None)
    assert added_and_changed(api.contact()) == ("Sam Rivera", None)
    assert added_and_changed(api.deal()) == ("Sam Rivera", None)


def test_an_edit_names_who_last_changed_it(api, alex):
    org = api.org()
    contact = api.contact()
    deal = api.deal()
    by_alex = Api(alex)
    changed = [
        by_alex.patch(f"/api/organizations/{org['id']}", {"name": "Acme Ltd"}),
        by_alex.patch(f"/api/contacts/{contact['id']}", {"phone": "555"}),
        by_alex.patch(f"/api/deals/{deal['id']}", {"value": 2000}),
    ]
    for record in changed:
        assert added_and_changed(record) == ("Sam Rivera", "Alex Chen")
    assert added_and_changed(api.get(f"/api/organizations/{org['id']}")) == (
        "Sam Rivera",
        "Alex Chen",
    )


def test_an_empty_edit_changes_nothing(api, alex):
    org = api.org()
    assert added_and_changed(
        Api(alex).patch(f"/api/organizations/{org['id']}", {})
    ) == (
        "Sam Rivera",
        None,
    )


def test_a_move_is_a_change_and_its_stage_change_names_the_mover(api, alex):
    deal = api.deal()
    moved = Api(alex).move(deal["id"], "qualified")
    assert added_and_changed(moved) == ("Sam Rivera", "Alex Chen")
    [entry] = api.get(f"/api/deals/{deal['id']}")["timeline"]
    assert entry["type"] == "stage_change"
    assert entry["created_by_name"] == "Alex Chen"


def test_a_move_within_its_column_is_a_change_too(api, alex):
    first = api.deal()
    second = api.deal()
    moved = Api(alex).move(second["id"], second["stage"], before_id=first["id"])
    assert added_and_changed(moved) == ("Sam Rivera", "Alex Chen")
    assert api.get(f"/api/deals/{second['id']}")["timeline"] == []


def test_a_stage_change_by_form_names_who_made_it(api, alex):
    deal = api.deal()
    Api(alex).patch(f"/api/deals/{deal['id']}", {"stage": "won"})
    [entry] = api.get(f"/api/deals/{deal['id']}")["timeline"]
    assert entry["created_by_name"] == "Alex Chen"


def test_activities_name_who_added_and_who_marked_them_done(api, alex):
    deal = api.deal()
    activity = api.activity(deal_id=deal["id"], follow_up_date="2026-12-01")
    assert added_and_changed(activity) == ("Sam Rivera", None)
    done = Api(alex).patch(f"/api/activities/{activity['id']}", {"done": True})
    assert added_and_changed(done) == ("Sam Rivera", "Alex Chen")


def test_the_dashboard_says_who_added_recent_activity(api):
    deal = api.deal()
    api.activity(deal_id=deal["id"])
    [recent] = api.get("/api/dashboard")["recent"]
    assert recent["created_by_name"] == "Sam Rivera"


def test_lists_and_pages_carry_the_names_and_times(api):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    api.deal(organization_id=org["id"], contact_id=contact["id"])
    page = api.get(f"/api/organizations/{org['id']}")
    for record in (
        api.get("/api/organizations")[0],
        api.get("/api/contacts")[0],
        api.get("/api/deals")[0],
        page,
        page["contacts"][0],
        page["deals"][0],
    ):
        assert record["created_by_name"] == "Sam Rivera"
        assert record["created_at"] and record["updated_at"]


def test_someone_with_no_name_shows_as_their_email(app):
    with TestClient(app, headers=signed_in(auth.LOCAL_PEOPLE[2])) as jo:
        made = jo.post("/api/organizations", json={"name": "Acme"}).json()
    assert made["created_by_name"] == "jo@accountable.example"


def test_a_renamed_person_shows_their_new_name_on_old_records(app, api):
    org = api.org()
    with app.state.engine.begin() as conn:
        conn.execute(
            update(db.users).where(db.users.c.id == "local-sam").values(name="Sam R.")
        )
    assert api.get(f"/api/organizations/{org['id']}")["created_by_name"] == "Sam R."


def test_sample_data_shows_as_sample_data_until_someone_changes_it(app, api):
    seed.seed(app.state.engine, date.fromisoformat(TODAY))
    org = api.get("/api/organizations")[0]
    assert added_and_changed(org) == ("Sample data", None)
    deal = api.get("/api/deals")[0]
    timeline = api.get(f"/api/deals/{deal['id']}")["timeline"]
    assert timeline
    assert all(entry["created_by_name"] == "Sample data" for entry in timeline)

    changed = api.patch(f"/api/organizations/{org['id']}", {"notes": "Met them"})
    assert added_and_changed(changed) == ("Sample data", "Sam Rivera")
