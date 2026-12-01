import pytest
from fastapi.testclient import TestClient

from accountable.main import create_app

TODAY = "2026-11-27"


@pytest.fixture
def client(tmp_path):
    app = create_app(db_path=tmp_path / "test.db", seed_if_empty=False)
    with TestClient(app) as c:
        yield c


class Api:
    """Small helpers so tests read as actions."""

    def __init__(self, client):
        self.c = client

    def ok(self, resp, status=200):
        assert resp.status_code == status, resp.text
        return resp.json()

    def org(self, **kw):
        return self.ok(
            self.c.post("/api/organizations", json={"name": "Acme", **kw}), 201
        )

    def contact(self, **kw):
        return self.ok(
            self.c.post("/api/contacts", json={"name": "Ann Lee", **kw}), 201
        )

    def deal(self, **kw):
        body = {"name": "Deal", "value": 1000, **kw}
        return self.ok(self.c.post(f"/api/deals?today={TODAY}", json=body), 201)

    def activity(self, **kw):
        body = {
            "type": "note",
            "description": "Hello",
            "occurred_at": "2026-11-20T10:00:00",
            **kw,
        }
        return self.ok(self.c.post("/api/activities", json=body), 201)

    def get(self, path):
        sep = "&" if "?" in path else "?"
        return self.ok(self.c.get(f"{path}{sep}today={TODAY}"))

    def patch(self, path, body):
        return self.ok(self.c.patch(f"{path}?today={TODAY}", json=body))

    def move(self, deal_id, stage, before_id=None, after_id=None):
        body = {"stage": stage, "before_id": before_id, "after_id": after_id}
        return self.ok(
            self.c.post(f"/api/deals/{deal_id}/move?today={TODAY}", json=body)
        )

    def column(self, stage):
        deals = sorted(self.get("/api/deals"), key=lambda d: d["position"])
        return [d["id"] for d in deals if d["stage"] == stage]


@pytest.fixture
def api(client):
    return Api(client)
