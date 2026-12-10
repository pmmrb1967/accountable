"""Serving the built frontend from the API's address (R76)."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from accountable.static import mount_frontend


@pytest.fixture
def site(tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<p>app</p>")
    (dist / "assets" / "app.js").write_text("console.log(1)")
    (tmp_path / "secret.txt").write_text("outside")
    app = FastAPI()

    @app.get("/api/health")
    def health():
        return {"status": "ok"}

    mount_frontend(app, dist)
    return TestClient(app)


def test_root_and_frontend_routes_get_the_app(site):
    for path in ("/", "/deals/3", "/organizations"):
        response = site.get(path)
        assert response.status_code == 200
        assert response.text == "<p>app</p>"


def test_a_built_file_is_served_as_itself(site):
    response = site.get("/assets/app.js")
    assert response.text == "console.log(1)"
    assert "javascript" in response.headers["content-type"]


def test_api_routes_win_and_unknown_api_paths_are_404_json(site):
    assert site.get("/api/health").json() == {"status": "ok"}
    response = site.get("/api/nothing")
    assert response.status_code == 404
    assert response.json() == {"detail": "Not found"}


def test_nothing_outside_the_build_is_served(site):
    assert site.get("/../secret.txt").text == "<p>app</p>"
    assert site.get("/%2e%2e/secret.txt").text == "<p>app</p>"


def test_an_unbuilt_frontend_says_so(tmp_path):
    app = FastAPI()
    mount_frontend(app, tmp_path / "missing")
    response = TestClient(app).get("/")
    assert response.status_code == 404
    assert "npm run build" in response.json()["detail"]
