"""The token check on every request (R65, concerns 17 and 18). Supabase tokens are
signed with a key pair made here and checked against signing keys served from memory:
no test ever reaches Supabase."""

import re
import shutil
from datetime import UTC, datetime, timedelta

import jwt
import jwt.algorithms
import pytest
from conftest import SAM, signed_in
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from sqlalchemy import select

from accountable import auth, config, db
from accountable.main import create_app

PROJECT = "https://project.supabase.co"
ISSUER = f"{PROJECT}/auth/v1"
OPEN = {("GET", "/api/health"), ("GET", "/api/config"), ("POST", "/api/local/sign-in")}


@pytest.fixture(scope="module")
def private_key():
    return ec.generate_private_key(ec.SECP256R1())


def jwks(private_key, kid="key-1") -> dict:
    public = jwt.algorithms.ECAlgorithm.to_jwk(private_key.public_key(), as_dict=True)
    return {"keys": [{**public, "kid": kid, "alg": "ES256", "use": "sig"}]}


def supabase_token(private_key, kid="key-1", **overrides) -> str:
    now = datetime.now(UTC)
    claims = {
        "sub": "8d4c0a6e-0000-4000-8000-000000000001",
        "email": "paula@example.com",
        "user_metadata": {"display_name": "Paula Reis"},
        "role": "authenticated",
        "aud": "authenticated",
        "iss": ISSUER,
        "iat": now,
        "exp": now + timedelta(hours=1),
        **overrides,
    }
    claims = {k: v for k, v in claims.items() if v is not None}
    return jwt.encode(claims, private_key, algorithm="ES256", headers={"kid": kid})


class FakeFetch:
    """Stands in for fetching the signing keys; counts the fetches."""

    def __init__(self, keys: dict):
        self.keys = keys
        self.calls = 0

    def __call__(self, url: str) -> dict:
        assert url == f"{ISSUER}/.well-known/jwks.json"
        self.calls += 1
        return self.keys


class Clock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def fetch(private_key):
    return FakeFetch(jwks(private_key))


@pytest.fixture
def clock():
    return Clock()


@pytest.fixture
def supabase_app(tmp_path, empty_db, fetch, clock):
    """The app in Supabase mode, on SQLite, with the signing keys served from memory."""
    path = tmp_path / "s.db"
    shutil.copy(empty_db, path)
    settings = config.Settings(
        sign_in="supabase",
        database_url=config.sqlite_url(path),
        host="127.0.0.1",
        port=8000,
        supabase_url=PROJECT,
        supabase_publishable_key="sb_publishable_abc",
    )
    keys = auth.SigningKeys(f"{ISSUER}/.well-known/jwks.json", fetch=fetch, clock=clock)
    return create_app(
        settings, seed_if_empty=False, tokens=auth.SupabaseTokens(PROJECT, keys)
    )


@pytest.fixture
def supabase(supabase_app):
    return TestClient(supabase_app)


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def api_routes(app):
    """Every API route, from the app's OpenAPI schema, so a new route is covered
    without anyone adding it to a list."""
    for path, operations in app.openapi()["paths"].items():
        for method in operations:
            yield method.upper(), path


def test_every_route_but_health_config_and_local_sign_in_refuses_the_signed_out(
    app, anon
):
    routes = sorted(set(api_routes(app)))
    assert len(routes) > 20
    for method, path in routes:
        if (method, path) in OPEN:
            continue
        response = anon.request(method, re.sub(r"\{\w+\}", "1", path))
        assert response.status_code == 401, (method, path)
        assert response.json() == {"detail": "Sign in to continue."}
        assert response.headers["www-authenticate"] == "Bearer"


def test_open_routes_answer_the_signed_out(anon):
    assert anon.get("/api/health").status_code == 200
    assert anon.get("/api/config").json() == {"sign_in": "local"}


@pytest.mark.parametrize(
    "header",
    [
        "Bearer",
        "Bearer not-a-token",
        "Basic c2FtOmFjY291bnRhYmxl",
        "Token " + auth.LocalTokens().issue(SAM),
    ],
)
def test_a_malformed_header_or_token_is_refused(anon, header):
    assert anon.get("/api/me", headers={"Authorization": header}).status_code == 401


def test_a_local_token_works_in_local_mode(client):
    assert client.get("/api/me").json() == {
        "id": "local-sam",
        "email": "sam@accountable.example",
        "name": "Sam Rivera",
        "display_name": "Sam Rivera",
    }


def test_an_expired_local_token_is_refused(anon):
    old = auth.LocalTokens().issue(SAM, now=datetime.now(UTC) - timedelta(days=31))
    assert anon.get("/api/me", headers=bearer(old)).status_code == 401


def test_a_local_token_signed_with_another_key_is_refused(anon):
    forged = jwt.encode(
        {
            "sub": "local-sam",
            "email": "x@y",
            "role": "authenticated",
            "aud": "authenticated",
            "iss": auth.LOCAL_ISSUER,
            "exp": datetime.now(UTC) + timedelta(days=1),
        },
        "a different key, long enough for HS256 to accept",
        algorithm="HS256",
    )
    assert anon.get("/api/me", headers=bearer(forged)).status_code == 401


def test_a_supabase_token_is_refused_in_local_mode(anon, private_key):
    assert (
        anon.get("/api/me", headers=bearer(supabase_token(private_key))).status_code
        == 401
    )


def test_a_supabase_token_names_the_person(supabase, private_key):
    response = supabase.get("/api/me", headers=bearer(supabase_token(private_key)))
    assert response.json() == {
        "id": "8d4c0a6e-0000-4000-8000-000000000001",
        "email": "paula@example.com",
        "name": "Paula Reis",
        "display_name": "Paula Reis",
    }


def test_no_display_name_means_the_email(supabase, private_key):
    token = supabase_token(private_key, user_metadata={})
    assert supabase.get("/api/me", headers=bearer(token)).json()["display_name"] == (
        "paula@example.com"
    )


@pytest.mark.parametrize(
    "overrides",
    [
        {"exp": datetime.now(UTC) - timedelta(minutes=1)},
        {"aud": "anon"},
        {"iss": "https://other.supabase.co/auth/v1"},
        {"role": "anon"},
        {"sub": None},
        {"email": None},
    ],
    ids=["expired", "audience", "issuer", "role", "no-sub", "no-email"],
)
def test_a_wrong_supabase_token_is_refused(supabase, private_key, overrides):
    token = supabase_token(private_key, **overrides)
    assert supabase.get("/api/me", headers=bearer(token)).status_code == 401


def test_a_local_token_is_refused_in_supabase_mode(supabase, fetch):
    token = auth.LocalTokens().issue(SAM)
    assert supabase.get("/api/me", headers=bearer(token)).status_code == 401
    assert fetch.calls == 0  # refused before any fetch


def test_a_token_signed_by_another_key_is_refused(supabase):
    stranger = ec.generate_private_key(ec.SECP256R1())
    token = supabase_token(stranger)  # same key id, wrong key
    assert supabase.get("/api/me", headers=bearer(token)).status_code == 401


def test_signing_keys_are_fetched_once_and_kept(supabase, private_key, fetch):
    for _ in range(3):
        supabase.get("/api/me", headers=bearer(supabase_token(private_key)))
    assert fetch.calls == 1


def test_an_unknown_key_fetches_again_at_most_once_a_minute(
    supabase, private_key, fetch, clock
):
    supabase.get("/api/me", headers=bearer(supabase_token(private_key)))
    rotated = ec.generate_private_key(ec.SECP256R1())
    fetch.keys = jwks(rotated, kid="key-2")
    token = supabase_token(rotated, kid="key-2")

    clock.now += 10
    assert supabase.get("/api/me", headers=bearer(token)).status_code == 401
    assert fetch.calls == 1  # too soon to fetch again

    clock.now += 60
    assert supabase.get("/api/me", headers=bearer(token)).status_code == 200
    assert fetch.calls == 2


def test_signing_keys_that_fail_to_load_give_503_not_a_sign_out(
    supabase, private_key, fetch, clock
):
    # A Supabase or network blip isn't a bad token: the browser keeps its session.
    good = fetch.keys
    fetch.keys = {"not": "a key set"}
    token = supabase_token(private_key)
    response = supabase.get("/api/me", headers=bearer(token))
    assert response.status_code == 503
    assert response.json() == {
        "detail": "Can't check your sign-in right now. Try again in a moment."
    }
    fetch.keys = good
    clock.now += 60
    assert supabase.get("/api/me", headers=bearer(token)).status_code == 200


def test_signing_keys_still_unavailable_until_the_next_fetch_give_503(
    supabase, private_key, fetch, clock
):
    # Within the minute after a failed fetch the key is still unknown, but that's
    # the outage, not a bad token: the next requests must not sign anyone out.
    good = fetch.keys
    fetch.keys = {"not": "a key set"}
    token = supabase_token(private_key)
    assert supabase.get("/api/me", headers=bearer(token)).status_code == 503

    fetch.keys = good
    clock.now += 10
    assert supabase.get("/api/me", headers=bearer(token)).status_code == 503
    assert fetch.calls == 1  # still at most one fetch a minute

    clock.now += 60
    assert supabase.get("/api/me", headers=bearer(token)).status_code == 200


def test_signing_keys_only_come_over_https():
    with pytest.raises(ValueError, match="https"):
        auth.SigningKeys("http://project.supabase.co/auth/v1/.well-known/jwks.json")


def stored_people(app) -> dict[str, tuple]:
    with app.state.engine.connect() as conn:
        rows = conn.execute(select(db.users.c.id, db.users.c.email, db.users.c.name))
        return {r.id: (r.email, r.name) for r in rows}


def test_the_person_is_saved_and_their_new_name_too(supabase_app, private_key):
    client = TestClient(supabase_app)
    person_id = "8d4c0a6e-0000-4000-8000-000000000001"
    client.get("/api/me", headers=bearer(supabase_token(private_key)))
    assert stored_people(supabase_app)[person_id] == ("paula@example.com", "Paula Reis")

    renamed = supabase_token(private_key, user_metadata={"display_name": "Paula R."})
    client.get("/api/me", headers=bearer(renamed))
    assert stored_people(supabase_app)[person_id] == ("paula@example.com", "Paula R.")


def test_a_failed_request_keeps_the_person_saved(app, client):
    # The person is saved in a transaction of their own, so a request that fails
    # afterwards doesn't undo it, and their next record can name them.
    assert client.post("/api/organizations", json={"name": ""}).status_code == 422
    assert "local-sam" in stored_people(app)
    assert client.post("/api/organizations", json={"name": "Acme"}).status_code == 201


def test_a_request_cant_say_who_made_it(client):
    response = client.post(
        "/api/organizations", json={"name": "Acme", "created_by": "local-alex"}
    )
    assert response.status_code == 422
    made = client.post("/api/organizations", json={"name": "Acme"}).json()
    assert made["created_by_name"] == "Sam Rivera"


def test_the_signed_in_helper_matches_what_a_browser_sends(app):
    with TestClient(app, headers=signed_in(SAM)) as c:
        assert c.get("/api/me").status_code == 200
