"""Settings, read once from the environment (and, in Supabase mode, from .env).

Two sign-in modes (spec concern 17): `supabase`, the default, for the deployed app and
`npm start`; `local`, for `npm run dev`, the seed and the tests, on a SQLite file with
no Supabase at all. Both read the Copilot's two OpenRouter settings from .env too, and
local mode nothing else (concern 32).
"""

import os
from collections.abc import Mapping
from dataclasses import dataclass, replace
from pathlib import Path
from typing import Literal

from dotenv import dotenv_values

REPO_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = REPO_ROOT / ".env"
FRONTEND_DIST = REPO_ROOT / "frontend" / "dist"
SUPABASE_SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")
DEFAULT_MODEL = "openrouter/free"
DEFAULT_OPENROUTER_URL = "https://openrouter.ai/api/v1"

SignIn = Literal["local", "supabase"]


class SettingsError(RuntimeError):
    """The app can't start with these settings; the message says why."""


@dataclass(frozen=True)
class Settings:
    sign_in: SignIn
    database_url: str
    host: str
    port: int
    supabase_url: str | None = None
    supabase_publishable_key: str | None = None
    openrouter_api_key: str | None = None
    openrouter_model: str = DEFAULT_MODEL
    openrouter_base_url: str = DEFAULT_OPENROUTER_URL

    @property
    def is_local(self) -> bool:
        return self.sign_in == "local"


def local(db_path: Path, port: int = 8000) -> Settings:
    """Local mode on a SQLite file."""
    return Settings(
        sign_in="local",
        database_url=sqlite_url(db_path),
        host="127.0.0.1",
        port=port,
    )


def sqlite_url(path: Path) -> str:
    return f"sqlite:///{path}"


def postgres_url(url: str) -> str:
    """Supabase gives `postgresql://…`; SQLAlchemy needs the psycopg driver named."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


def load(
    environ: Mapping[str, str] | None = None, env_file: Path = ENV_FILE
) -> Settings:
    env = os.environ if environ is None else environ
    mode = env.get("ACCOUNTABLE_SIGN_IN", "supabase")
    from_file = _read_env_file(env_file)
    if mode == "local":
        settings = _load_local(env)
    elif mode == "supabase":
        settings = _load_supabase(env, from_file)
    else:
        raise SettingsError(
            f"ACCOUNTABLE_SIGN_IN must be local or supabase, not {mode!r}."
        )
    return _with_openrouter(settings, env, from_file)


def _read_env_file(env_file: Path) -> Mapping[str, str | None]:
    return dotenv_values(env_file) if env_file.is_file() else {}


def _with_openrouter(
    settings: Settings, env: Mapping[str, str], from_file: Mapping[str, str | None]
) -> Settings:
    """The Copilot's settings: key and model from the environment or .env, in both
    modes; the base URL from the environment only, so .env can't point the tests'
    backend away from their stand-in (concern 32)."""

    def setting(name: str) -> str:
        return (env.get(name) or from_file.get(name) or "").strip()

    base_url = (env.get("OPENROUTER_BASE_URL") or "").strip().rstrip("/")
    return replace(
        settings,
        openrouter_api_key=setting("OPENROUTER_API_KEY") or None,
        openrouter_model=setting("OPENROUTER_MODEL") or DEFAULT_MODEL,
        openrouter_base_url=base_url or DEFAULT_OPENROUTER_URL,
    )


def _load_local(env: Mapping[str, str]) -> Settings:
    if env.get("RENDER"):
        raise SettingsError(
            "Local sign-in can't run on Render. Unset ACCOUNTABLE_SIGN_IN there."
        )
    path = env.get("ACCOUNTABLE_DB")
    db_path = Path(path) if path else REPO_ROOT / "data" / "accountable.db"
    return local(db_path, port=int(env.get("ACCOUNTABLE_API_PORT", "8000")))


def _load_supabase(
    env: Mapping[str, str], from_file: Mapping[str, str | None]
) -> Settings:
    # A setting already in the environment wins over .env.
    values = {
        name: (env.get(name) or from_file.get(name) or "").strip()
        for name in SUPABASE_SETTINGS
    }
    missing = [name for name, value in values.items() if not value]
    if missing:
        raise SettingsError(
            "Accountable needs these settings to sign in with Supabase: "
            + ", ".join(missing)
            + ". Put them in .env, or set ACCOUNTABLE_SIGN_IN=local to run locally."
        )
    return Settings(
        sign_in="supabase",
        database_url=postgres_url(values["DATABASE_URL"]),
        host="0.0.0.0",
        port=int(env.get("PORT") or from_file.get("PORT") or "8000"),
        supabase_url=values["SUPABASE_URL"].rstrip("/"),
        supabase_publishable_key=values["SUPABASE_PUBLISHABLE_KEY"],
    )
