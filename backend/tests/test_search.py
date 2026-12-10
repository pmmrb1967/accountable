"""The top bar's search (R71–R74, concern 20)."""

import pytest


def names(hits: list[dict]) -> list[str]:
    return [h["name"] for h in hits]


def search(api, text: str) -> dict:
    return api.ok(api.c.get("/api/search", params={"q": text}))


@pytest.fixture
def records(api):
    acme = api.org(name="Acme Logistics", industry="Logistics")
    api.org(name="Émile Ørsted Partners", industry="Finance")
    api.contact(name="Ann Acmeson", organization_id=acme["id"])
    api.contact(name="Bo Lee")
    api.deal(name="Acme fleet renewal", organization_id=acme["id"], stage="proposal")
    api.deal(name="100% uptime_plan")
    return acme


def test_finds_an_organization_a_contact_and_a_deal_by_part_of_a_name(api, records):
    found = search(api, "ACME")
    assert found["organizations"] == [
        {"id": records["id"], "name": "Acme Logistics", "industry": "Logistics"}
    ]
    assert found["contacts"] == [
        {
            "id": found["contacts"][0]["id"],
            "name": "Ann Acmeson",
            "organization_name": "Acme Logistics",
        }
    ]
    [deal] = found["deals"]
    assert (deal["name"], deal["organization_name"], deal["stage"]) == (
        "Acme fleet renewal",
        "Acme Logistics",
        "proposal",
    )


def test_ignores_case_for_letters_beyond_english(api, records):
    assert names(search(api, "émile")["organizations"]) == ["Émile Ørsted Partners"]
    assert names(search(api, "ØRSTED")["organizations"]) == ["Émile Ørsted Partners"]


def test_percent_and_underscore_match_only_themselves(api, records):
    assert names(search(api, "100%")["deals"]) == ["100% uptime_plan"]
    assert names(search(api, "%")["deals"]) == ["100% uptime_plan"]
    assert names(search(api, "e_p")["deals"]) == ["100% uptime_plan"]
    assert search(api, "a_m")["deals"] == []


def test_spaces_around_the_text_dont_count(api, records):
    assert names(search(api, "  bo lee  ")["contacts"]) == ["Bo Lee"]


def test_names_starting_with_the_text_come_first_then_name_order(api):
    for name in ("Zeta Smith", "Smithers", "Anna Smith", "Smith & Co"):
        api.contact(name=name)
    assert names(search(api, "smith")["contacts"]) == [
        "Smith & Co",
        "Smithers",
        "Anna Smith",
        "Zeta Smith",
    ]


def test_at_most_five_of_each(api):
    for i in range(7):
        api.org(name=f"Northwind {i}")
    assert names(search(api, "northwind")["organizations"]) == [
        f"Northwind {i}" for i in range(5)
    ]


def test_empty_text_finds_nothing(api, records):
    empty = {"organizations": [], "contacts": [], "deals": []}
    assert search(api, "") == empty
    assert search(api, "   ") == empty
    assert search(api, "zzzz") == empty


def test_signed_out_is_refused(anon):
    assert anon.get("/api/search", params={"q": "acme"}).status_code == 401
