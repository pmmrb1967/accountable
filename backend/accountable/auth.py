"""Who is signed in (spec sign-in.md): tokens in both sign-in modes, the person a token
names, and local sign-in.

Every API route but health and config depends on `current_person`, which refuses a
request without a valid token (R65). The person comes from the token only.
"""

import json
import time
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any, Protocol

import jwt
from fastapi import Depends, HTTPException, Request
from sqlalchemy import Connection, Engine, insert, select, update
from sqlalchemy.exc import IntegrityError

from accountable.db import users

AUDIENCE = "authenticated"
SIGN_IN_TO_CONTINUE = "Sign in to continue."
WRONG_PASSWORD = "That email and password don't match."


@dataclass(frozen=True)
class Person:
    id: str
    email: str
    name: str | None = None

    @property
    def display_name(self) -> str:
        """The display name, or the email when there's none (concern 18)."""
        return self.name or self.email


class TokenError(Exception):
    """The token can't be trusted."""


class KeysUnavailable(Exception):
    """Supabase's signing keys can't be fetched, so no token can be checked now.
    Not the person's fault: the request fails with 503 and the session stays."""


class Tokens(Protocol):
    def check(self, token: str) -> Person: ...


def _person(claims: dict[str, Any]) -> Person:
    if (
        claims.get("role") != AUDIENCE
        or not claims.get("sub")
        or not claims.get("email")
    ):
        raise TokenError("not a signed-in person")
    metadata = claims.get("user_metadata") or {}
    name = str(metadata.get("display_name") or "").strip() or None
    return Person(id=str(claims["sub"]), email=str(claims["email"]), name=name)


# Local mode (R70)

LOCAL_PASSWORD = "accountable"
LOCAL_PEOPLE = (
    Person("local-sam", "sam@accountable.example", "Sam Rivera"),
    Person("local-alex", "alex@accountable.example", "Alex Chen"),
    Person("local-jo", "jo@accountable.example"),
)
LOCAL_ISSUER = "accountable-local"
LOCAL_DAYS = 30
# Not a secret: local mode only runs on the computer's own SQLite file, and Supabase
# mode accepts only Supabase's asymmetric algorithms, so these tokens never work there.
_LOCAL_SIGNING_VALUE = "accountable local sign-in, no security weight"


class LocalTokens:
    def sign_in(self, email: str, password: str) -> Person | None:
        wanted = email.strip().lower()
        for person in LOCAL_PEOPLE:
            if person.email == wanted and password == LOCAL_PASSWORD:
                return person
        return None

    def issue(self, person: Person, now: datetime | None = None) -> str:
        now = now or datetime.now(UTC)
        claims = {
            "sub": person.id,
            "email": person.email,
            "user_metadata": {"display_name": person.name} if person.name else {},
            "role": AUDIENCE,
            "aud": AUDIENCE,
            "iss": LOCAL_ISSUER,
            "iat": now,
            "exp": now + timedelta(days=LOCAL_DAYS),
        }
        return jwt.encode(claims, _LOCAL_SIGNING_VALUE, algorithm="HS256")

    def check(self, token: str) -> Person:
        try:
            claims = jwt.decode(
                token,
                _LOCAL_SIGNING_VALUE,
                algorithms=["HS256"],
                audience=AUDIENCE,
                issuer=LOCAL_ISSUER,
                options={"require": ["exp", "sub"]},
            )
        except jwt.PyJWTError as error:
            raise TokenError(str(error)) from error
        return _person(claims)


# Supabase mode


def _fetch_json(url: str) -> dict[str, Any]:
    with urllib.request.urlopen(url, timeout=5) as response:
        return json.load(response)


class SigningKeys:
    """The project's public signing keys, fetched once and kept. A token naming a key
    not seen yet fetches them again, at most once a minute, so a key rotation is picked
    up and bad tokens can't make the server fetch on every request."""

    def __init__(
        self,
        url: str,
        fetch: Callable[[str], dict[str, Any]] = _fetch_json,
        clock: Callable[[], float] = time.monotonic,
        min_gap_seconds: float = 60,
    ):
        if not url.startswith("https://"):
            raise ValueError("Supabase's signing keys must come over https")
        self.url = url
        self._fetch = fetch
        self._clock = clock
        self._min_gap = min_gap_seconds
        self._keys: dict[str, jwt.PyJWK] = {}
        self._fetched_at: float | None = None
        self._last_fetch_failed = False

    def key(self, key_id: str) -> jwt.PyJWK:
        if key_id not in self._keys and self._may_fetch():
            self._load()
        if key_id not in self._keys:
            if self._last_fetch_failed:
                # Unknown only because the keys couldn't be loaded: not a bad token.
                raise KeysUnavailable("Supabase's signing keys are still unavailable")
            raise TokenError("unknown signing key")
        return self._keys[key_id]

    def _may_fetch(self) -> bool:
        return (
            self._fetched_at is None
            or self._clock() - self._fetched_at >= self._min_gap
        )

    def _load(self) -> None:
        self._fetched_at = self._clock()
        try:
            found = jwt.PyJWKSet.from_dict(self._fetch(self.url))
        except (OSError, ValueError, jwt.PyJWTError) as error:
            self._last_fetch_failed = True
            raise KeysUnavailable("can't load Supabase's signing keys") from error
        self._last_fetch_failed = False
        self._keys = {k.key_id: k for k in found.keys if k.key_id}


class SupabaseTokens:
    # Only the asymmetric algorithms Supabase signs with; a local HS256 token fails.
    ALGORITHMS = ("ES256", "RS256")

    def __init__(self, supabase_url: str, keys: SigningKeys | None = None):
        self.issuer = f"{supabase_url}/auth/v1"
        self.keys = keys or SigningKeys(f"{self.issuer}/.well-known/jwks.json")

    def check(self, token: str) -> Person:
        try:
            header = jwt.get_unverified_header(token)
        except jwt.PyJWTError as error:
            raise TokenError(str(error)) from error
        if header.get("alg") not in self.ALGORITHMS or not header.get("kid"):
            raise TokenError("not signed by Supabase")
        key = self.keys.key(str(header["kid"]))
        try:
            claims = jwt.decode(
                token,
                key.key,
                algorithms=list(self.ALGORITHMS),
                audience=AUDIENCE,
                issuer=self.issuer,
                options={"require": ["exp", "sub"]},
            )
        except jwt.PyJWTError as error:
            raise TokenError(str(error)) from error
        return _person(claims)


# The dependency


def refused() -> HTTPException:
    return HTTPException(
        status_code=401,
        detail=SIGN_IN_TO_CONTINUE,
        headers={"WWW-Authenticate": "Bearer"},
    )


def current_person(request: Request) -> Person:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise refused()
    try:
        person = request.app.state.tokens.check(token.strip())
    except TokenError:
        raise refused() from None
    except KeysUnavailable:
        raise HTTPException(
            status_code=503,
            detail="Can't check your sign-in right now. Try again in a moment.",
        ) from None
    remember(request.app.state.engine, person, request.app.state.people_seen)
    return person


Me = Depends(current_person)


def remember(engine: Engine, person: Person, seen: dict[str, Person]) -> None:
    """Keep the person in `users`, so their name shows on what they add (concern 18).
    Writes only when their email or name changed since this app last saw them, in a
    transaction of its own, so a request that fails later can't undo it."""
    if seen.get(person.id) == person:
        return
    try:
        with engine.begin() as conn:
            _save(conn, person)
    except IntegrityError:
        pass  # another request saved them first
    seen[person.id] = person


def save_local_people(engine: Engine) -> None:
    """Keep the local accounts in `users`. The seed calls this after a reset, so a
    running local app, which remembers having saved them, never points at a missing
    row (the end-to-end tests reset the database under a running server)."""
    with engine.begin() as conn:
        for person in LOCAL_PEOPLE:
            _save(conn, person)


def _save(conn: Connection, person: Person) -> None:
    stored = conn.execute(
        select(users.c.email, users.c.name).where(users.c.id == person.id)
    ).first()
    if stored is None:
        conn.execute(
            insert(users).values(id=person.id, email=person.email, name=person.name)
        )
    elif (stored.email, stored.name) != (person.email, person.name):
        conn.execute(
            update(users)
            .where(users.c.id == person.id)
            .values(email=person.email, name=person.name)
        )
