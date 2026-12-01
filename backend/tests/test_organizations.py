def test_create_with_name_only(api):
    org = api.org()
    assert org["name"] == "Acme"
    assert org["website"] is None


def test_name_is_required(client):
    assert client.post("/api/organizations", json={"name": "  "}).status_code == 422
    assert client.post("/api/organizations", json={}).status_code == 422


def test_list_includes_counts_and_open_value(api):
    org = api.org()
    api.contact(organization_id=org["id"])
    api.deal(organization_id=org["id"], value=5000, stage="proposal")
    api.deal(organization_id=org["id"], value=7000, stage="won")
    [row] = api.get("/api/organizations")
    assert row["contact_count"] == 1
    assert row["open_deal_count"] == 1
    assert row["open_value"] == 5000


def test_patch_updates_fields(api):
    org = api.org()
    updated = api.patch(f"/api/organizations/{org['id']}", {"industry": "Retail"})
    assert updated["industry"] == "Retail"
    assert updated["name"] == "Acme"


def test_get_unknown_is_404(client):
    assert client.get("/api/organizations/99").status_code == 404


def test_detail_has_contacts_deals_and_combined_timeline_newest_first(api):
    org = api.org()
    c = api.contact(organization_id=org["id"])
    d = api.deal(organization_id=org["id"])
    other = api.contact(name="Not linked")
    api.activity(
        contact_id=c["id"], description="on contact", occurred_at="2026-11-01T09:00:00"
    )
    api.activity(
        deal_id=d["id"], description="on deal", occurred_at="2026-11-02T09:00:00"
    )
    api.activity(contact_id=other["id"], description="elsewhere")
    detail = api.get(f"/api/organizations/{org['id']}")
    assert [x["id"] for x in detail["contacts"]] == [c["id"]]
    assert [x["id"] for x in detail["deals"]] == [d["id"]]
    assert [a["description"] for a in detail["timeline"]] == ["on deal", "on contact"]
    assert detail["timeline"][0]["deal_name"] == "Deal"


def test_delete_keeps_contacts_and_deals_without_organization(api, client):
    org = api.org()
    c = api.contact(organization_id=org["id"])
    d = api.deal(organization_id=org["id"])
    impact = api.get(f"/api/organizations/{org['id']}/delete-impact")
    assert impact == {"contacts": 1, "deals": 1}
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert api.get(f"/api/contacts/{c['id']}")["organization_id"] is None
    assert api.get(f"/api/deals/{d['id']}")["organization_id"] is None
