from fastapi.testclient import TestClient

from accountable.main import create_app


def test_health_reports_ok(tmp_path):
    client = TestClient(create_app(db_path=tmp_path / "t.db"))
    assert client.get("/api/health").json() == {"status": "ok"}
