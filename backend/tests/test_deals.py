def test_create_with_name_and_value_only(api):
    d = api.deal()
    assert d["stage"] == "new"
    assert d["probability"] == 10
    assert d["expected_revenue"] == 100
    assert d["is_late"] is False


def test_value_is_required_and_not_negative(client):
    assert client.post("/api/deals", json={"name": "D"}).status_code == 422
    assert client.post("/api/deals", json={"name": "D", "value": -1}).status_code == 422


def test_create_in_stage_takes_its_probability(api):
    assert api.deal(stage="proposal")["probability"] == 50


def test_create_with_hand_set_probability(api):
    assert api.deal(stage="proposal", probability=60)["probability"] == 60


def test_create_as_won_or_lost_with_no_close_date_sets_today(api):
    assert api.deal(stage="won")["close_date"] == "2026-11-27"
    assert api.deal(stage="lost")["close_date"] == "2026-11-27"


def test_create_as_won_keeps_a_given_close_date(api):
    assert api.deal(stage="won", close_date="2026-10-03")["close_date"] == "2026-10-03"


def test_create_open_deal_with_no_close_date_keeps_none(api):
    assert api.deal(stage="proposal")["close_date"] is None


def test_deal_created_as_won_counts_on_the_dashboard(api):
    api.deal(stage="won", value=4000)
    tiles = api.get("/api/dashboard")["tiles"]
    assert tiles["won_this_month_value"] == 4000
    assert tiles["won_this_month_count"] == 1


def test_new_deal_goes_to_top_of_its_column(api):
    a = api.deal(stage="qualified")
    b = api.deal(stage="qualified")
    assert api.column("qualified") == [b["id"], a["id"]]


def test_list_shows_names_and_lateness(api):
    org = api.org(name="Quarry Bank")
    c = api.contact(name="Priya Nair")
    api.deal(
        organization_id=org["id"],
        contact_id=c["id"],
        stage="proposal",
        close_date="2026-11-20",
    )
    [d] = api.get("/api/deals")
    assert d["organization_name"] == "Quarry Bank"
    assert d["contact_name"] == "Priya Nair"
    assert d["is_late"] is True


def test_stage_change_by_patch_sets_probability_and_logs_entry(api):
    d = api.deal(stage="proposal")
    updated = api.patch(f"/api/deals/{d['id']}", {"stage": "negotiation"})
    assert updated["probability"] == 75
    [entry] = api.get(f"/api/deals/{d['id']}")["timeline"]
    assert entry["type"] == "stage_change"
    assert entry["description"] == "Moved from Proposal to Negotiation"


def test_patch_with_stage_and_probability_keeps_typed_probability(api):
    d = api.deal(stage="proposal")
    body = {"stage": "negotiation", "probability": 60}
    assert api.patch(f"/api/deals/{d['id']}", body)["probability"] == 60


def test_patch_to_won_sets_close_date_today(api):
    d = api.deal(stage="negotiation", close_date="2027-01-10")
    assert (
        api.patch(f"/api/deals/{d['id']}", {"stage": "won"})["close_date"]
        == "2026-11-27"
    )


def test_patch_to_won_with_close_date_keeps_that_date(api):
    d = api.deal(stage="negotiation", close_date="2027-01-10")
    body = {"stage": "won", "close_date": "2026-11-20"}
    assert api.patch(f"/api/deals/{d['id']}", body)["close_date"] == "2026-11-20"


def test_patch_to_won_keeps_a_close_date_sent_equal_to_the_stored_one(api):
    # The form only sends the close date when the user set it, so it wins even unchanged.
    d = api.deal(stage="negotiation", close_date="2026-11-20")
    body = {"stage": "won", "close_date": "2026-11-20"}
    assert api.patch(f"/api/deals/{d['id']}", body)["close_date"] == "2026-11-20"


def test_form_save_to_lost_with_no_close_date_sets_today(api):
    d = api.deal(stage="proposal")
    assert (
        api.patch(f"/api/deals/{d['id']}", {"stage": "lost", "close_date": None})[
            "close_date"
        ]
        == "2026-11-27"
    )


def test_patch_without_stage_change_logs_nothing(api):
    d = api.deal()
    api.patch(f"/api/deals/{d['id']}", {"name": "Renamed", "stage": "new"})
    assert api.get(f"/api/deals/{d['id']}")["timeline"] == []


def test_stage_change_by_patch_moves_deal_to_top_of_new_column(api):
    old = api.deal(stage="qualified")
    d = api.deal(stage="new")
    api.patch(f"/api/deals/{d['id']}", {"stage": "qualified"})
    assert api.column("qualified") == [d["id"], old["id"]]


def test_delete_removes_activities_including_stage_changes(api, client):
    c = api.contact()
    d = api.deal(contact_id=c["id"])
    api.activity(deal_id=d["id"])
    api.patch(f"/api/deals/{d['id']}", {"stage": "qualified"})
    assert api.get(f"/api/deals/{d['id']}/delete-impact") == {"activities": 2}
    assert client.delete(f"/api/deals/{d['id']}").status_code == 204
    assert api.get(f"/api/contacts/{c['id']}")["timeline"] == []


def test_unknown_contact_rejected(client):
    body = {"name": "D", "value": 1, "contact_id": 5}
    assert client.post("/api/deals", json=body).status_code == 422
