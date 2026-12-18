import os
import shutil
from dataclasses import replace

import pytest
from copilot_standin import StandIn
from fastapi.testclient import TestClient
from sqlalchemy import event

from accountable import auth, config, db, migrate
from accountable.main import create_app

TODAY = "2026-11-27"
SAM, ALEX, JO = auth.LOCAL_PEOPLE
SLOW_SECONDS = 1.0


def signed_in(person: auth.Person) -> dict[str, str]:
    """The header a browser signed in as `person` sends, in local mode."""
    return {"Authorization": f"Bearer {auth.LocalTokens().issue(person)}"}


@pytest.fixture(scope="session")
def empty_db(tmp_path_factory):
    """A migrated, empty database, made once and copied for each test (it's faster)."""
    path = tmp_path_factory.mktemp("template") / "empty.db"
    engine = db.make_engine(config.sqlite_url(path))
    migrate.prepare_database(engine)
    engine.dispose()
    return path


@pytest.fixture
def app(tmp_path, empty_db):
    path = tmp_path / "test.db"
    shutil.copy(empty_db, path)
    app = create_app(config.local(path), seed_if_empty=False)
    skip_disk_sync(app.state.engine)
    return app


def skip_disk_sync(engine):
    """A test's database is thrown away, so it needn't survive a power cut: without
    waiting for the disk on every commit, each request is a few ms faster on Windows."""

    @event.listens_for(engine, "connect")
    def _no_sync(dbapi_connection, _record):
        dbapi_connection.execute("PRAGMA synchronous=OFF")

    engine.dispose()  # drop connections opened before the listener


COPILOT_KEY = "sk-or-v1-made-up"
COPILOT_BASE = "http://openrouter.test/api/v1"


@pytest.fixture
def standin():
    return StandIn()


@pytest.fixture
def copilot_app(app, standin):
    """The `app` fixture with a made-up OpenRouter key and the stand-in in place of
    OpenRouter, so `client` and `api` talk to the Copilot's app."""
    app.state.settings = replace(
        app.state.settings,
        openrouter_api_key=COPILOT_KEY,
        openrouter_base_url=COPILOT_BASE,
    )
    app.state.openrouter_transport = standin.transport
    return app


@pytest.fixture
def client(app):
    """Signed in as Sam Rivera."""
    with TestClient(app, headers=signed_in(SAM)) as c:
        yield c


@pytest.fixture
def alex(app):
    """Signed in as Alex Chen, on the same app as `client`."""
    with TestClient(app, headers=signed_in(ALEX)) as c:
        yield c


@pytest.fixture
def anon(app):
    """Signed out."""
    with TestClient(app) as c:
        yield c


@pytest.hookimpl(wrapper=True)
def pytest_runtest_makereport(item, call):
    """A unit test that takes a second or more fails, except on CI, whose machine is
    much slower (R82, concern 23)."""
    report = yield
    if (
        report.passed
        and report.when in ("setup", "call")
        and call.duration >= SLOW_SECONDS
        and not os.environ.get("CI")
    ):
        report.outcome = "failed"
        report.longrepr = (
            f"{report.when} took {call.duration:.2f}s; a unit test must run in under "
            f"{SLOW_SECONDS:.0f} second (spec R82)."
        )
    return report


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
