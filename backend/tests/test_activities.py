def test_logging_on_deal_links_main_contact(api):
    c = api.contact()
    d = api.deal(contact_id=c["id"])
    a = api.activity(deal_id=d["id"], type="call")
    assert a["contact_id"] == c["id"]
    assert [x["id"] for x in api.get(f"/api/contacts/{c['id']}")["timeline"]] == [
        a["id"]
    ]


def test_logging_on_deal_without_contact_links_deal_only(api):
    d = api.deal()
    assert api.activity(deal_id=d["id"])["contact_id"] is None


def test_changing_main_contact_does_not_move_old_activities(api):
    c1, c2 = api.contact(name="One"), api.contact(name="Two")
    d = api.deal(contact_id=c1["id"])
    a = api.activity(deal_id=d["id"])
    api.patch(f"/api/deals/{d['id']}", {"contact_id": c2["id"]})
    assert [x["id"] for x in api.get(f"/api/contacts/{c1['id']}")["timeline"]] == [
        a["id"]
    ]
    assert api.get(f"/api/contacts/{c2['id']}")["timeline"] == []


def test_needs_a_contact_or_deal(client):
    body = {"type": "note", "description": "x"}
    assert client.post("/api/activities", json=body).status_code == 422


def test_stage_change_cannot_be_created_by_hand(api, client):
    c = api.contact()
    body = {"type": "stage_change", "description": "x", "contact_id": c["id"]}
    assert client.post("/api/activities", json=body).status_code == 422


def test_stage_change_cannot_be_edited_or_deleted(api, client):
    d = api.deal()
    api.patch(f"/api/deals/{d['id']}", {"stage": "qualified"})
    [entry] = api.get(f"/api/deals/{d['id']}")["timeline"]
    assert (
        client.patch(
            f"/api/activities/{entry['id']}", json={"description": "y"}
        ).status_code
        == 422
    )
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 422


def test_edit_and_mark_done(api):
    c = api.contact()
    a = api.activity(contact_id=c["id"], follow_up_date="2026-12-01")
    assert a["done"] is False
    updated = api.patch(
        f"/api/activities/{a['id']}", {"done": True, "description": "Changed"}
    )
    assert updated["done"] is True
    assert updated["description"] == "Changed"


def test_delete_user_activity(api, client):
    c = api.contact()
    a = api.activity(contact_id=c["id"])
    assert client.delete(f"/api/activities/{a['id']}").status_code == 204
    assert api.get(f"/api/contacts/{c['id']}")["timeline"] == []


def test_occurred_at_defaults_to_now(api, client):
    c = api.contact()
    body = {"type": "email", "description": "x", "contact_id": c["id"]}
    resp = client.post("/api/activities", json=body)
    assert resp.status_code == 201
    assert resp.json()["occurred_at"]


def test_long_description_is_saved(api):
    c = api.contact()
    text = "Long call notes. " * 50
    a = api.activity(contact_id=c["id"], description=text)
    assert a["description"] == text.strip()
    edited = api.patch(f"/api/activities/{a['id']}", {"description": text + "More."})
    assert edited["description"].endswith("More.")


def test_empty_description_is_rejected(api):
    c = api.contact()
    resp = api.c.post(
        "/api/activities",
        json={"type": "note", "contact_id": c["id"], "description": "  "},
    )
    assert resp.status_code == 422


def test_one_activity_with_its_contact_and_deal_names(api):
    c = api.contact(name="Ada Acmeson")
    d = api.deal(name="Acme renewal", contact_id=c["id"])
    a = api.activity(deal_id=d["id"], type="call", follow_up_date="2027-01-12")
    got = api.get(f"/api/activities/{a['id']}")
    assert (got["id"], got["type"], got["follow_up_date"]) == (
        a["id"],
        "call",
        "2027-01-12",
    )
    assert (got["contact_name"], got["deal_name"]) == ("Ada Acmeson", "Acme renewal")


def test_unknown_activity_is_not_found(client):
    assert client.get("/api/activities/999").status_code == 404


def test_reading_an_activity_needs_a_token(api, anon):
    a = api.activity(contact_id=api.contact()["id"])
    assert anon.get(f"/api/activities/{a['id']}").status_code == 401
