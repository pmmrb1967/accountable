def test_create_lead_with_name_only(api):
    c = api.contact()
    assert c["status"] == "lead"
    assert c["organization_id"] is None


def test_unknown_status_rejected(client):
    assert (
        client.post("/api/contacts", json={"name": "A", "status": "vip"}).status_code
        == 422
    )


def test_unknown_organization_rejected(client):
    assert (
        client.post(
            "/api/contacts", json={"name": "A", "organization_id": 42}
        ).status_code
        == 422
    )


def test_list_filters_by_status_and_shows_organization_name(api):
    org = api.org(name="Bluepeak")
    api.contact(name="A", status="lead", organization_id=org["id"])
    api.contact(name="B", status="customer")
    leads = api.get("/api/contacts?status=lead")
    assert [c["name"] for c in leads] == ["A"]
    assert leads[0]["organization_name"] == "Bluepeak"
    assert len(api.get("/api/contacts")) == 2


def test_detail_has_deals_and_timeline(api):
    c = api.contact()
    d = api.deal(contact_id=c["id"])
    api.activity(
        contact_id=c["id"], description="first", occurred_at="2026-11-01T09:00:00"
    )
    api.activity(
        contact_id=c["id"], description="second", occurred_at="2026-11-03T09:00:00"
    )
    detail = api.get(f"/api/contacts/{c['id']}")
    assert [x["id"] for x in detail["deals"]] == [d["id"]]
    assert [a["description"] for a in detail["timeline"]] == ["second", "first"]


def test_patch_status(api):
    c = api.contact()
    assert (
        api.patch(f"/api/contacts/{c['id']}", {"status": "qualified"})["status"]
        == "qualified"
    )


def test_delete_removes_activities_and_unlinks_deals(api, client):
    c = api.contact()
    d = api.deal(contact_id=c["id"])
    api.activity(contact_id=c["id"])
    api.activity(deal_id=d["id"])  # linked to the contact too (R26)
    impact = api.get(f"/api/contacts/{c['id']}/delete-impact")
    assert impact == {"activities": 2, "activities_on_deals": 1, "deals": 1}
    assert client.delete(f"/api/contacts/{c['id']}").status_code == 204
    deal = api.get(f"/api/deals/{d['id']}")
    assert deal["contact_id"] is None
    assert deal["timeline"] == []
