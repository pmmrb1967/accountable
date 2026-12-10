"""The browser's settings, local sign-in and who is signed in (R70, sign-in.md)."""

import shutil

import pytest
from fastapi.testclient import TestClient

from accountable import auth, config
from accountable.main import create_app


@pytest.fixture
def supabase_mode(tmp_path, empty_db):
    path = tmp_path / "s.db"
    shutil.copy(empty_db, path)
    settings = config.Settings(
        sign_in="supabase",
        database_url=config.sqlite_url(path),
        host="127.0.0.1",
        port=8000,
        supabase_url="https://project.supabase.co",
        supabase_publishable_key="sb_publishable_abc",
    )
    return TestClient(create_app(settings, seed_if_empty=False))


def test_config_in_local_mode(anon):
    assert anon.get("/api/config").json() == {"sign_in": "local"}


def test_config_in_supabase_mode_gives_only_the_publishable_key(supabase_mode):
    assert supabase_mode.get("/api/config").json() == {
        "sign_in": "supabase",
        "supabase_url": "https://project.supabase.co",
        "supabase_publishable_key": "sb_publishable_abc",
    }


@pytest.mark.parametrize("person", auth.LOCAL_PEOPLE, ids=lambda p: p.email)
def test_each_local_person_signs_in(anon, person):
    response = anon.post(
        "/api/local/sign-in", json={"email": person.email, "password": "accountable"}
    )
    token = response.json()["token"]
    me = anon.get("/api/me", headers={"Authorization": f"Bearer {token}"}).json()
    assert me["id"] == person.id
    assert me["display_name"] == (person.name or person.email)


def test_local_sign_in_ignores_case_and_spaces_in_the_email(anon):
    body = {"email": "  Sam@Accountable.Example ", "password": "accountable"}
    assert anon.post("/api/local/sign-in", json=body).status_code == 200


@pytest.mark.parametrize(
    "body",
    [
        {"email": "sam@accountable.example", "password": "wrong"},
        {"email": "nobody@accountable.example", "password": "accountable"},
    ],
)
def test_a_wrong_email_or_password_is_refused(anon, body):
    response = anon.post("/api/local/sign-in", json=body)
    assert response.status_code == 401
    assert response.json() == {"detail": "That email and password don't match."}


def test_local_sign_in_doesnt_exist_in_supabase_mode(supabase_mode):
    body = {"email": "sam@accountable.example", "password": "accountable"}
    assert supabase_mode.post("/api/local/sign-in", json=body).status_code == 404


def test_jo_has_no_name_so_shows_their_email(app):
    jo = auth.LOCAL_PEOPLE[2]
    token = auth.LocalTokens().issue(jo)
    with TestClient(app, headers={"Authorization": f"Bearer {token}"}) as c:
        assert c.get("/api/me").json() == {
            "id": "local-jo",
            "email": "jo@accountable.example",
            "name": None,
            "display_name": "jo@accountable.example",
        }
