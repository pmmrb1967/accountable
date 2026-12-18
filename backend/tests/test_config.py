"""Settings in both sign-in modes (spec concern 17, R78)."""

from pathlib import Path

import pytest

from accountable import config

SUPABASE = {
    "DATABASE_URL": "postgresql://user:pw@pooler.example:5432/postgres",
    "SUPABASE_URL": "https://project.supabase.co/",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_abc",
}


def env_file(tmp_path: Path, **values: str) -> Path:
    path = tmp_path / ".env"
    path.write_text("".join(f"{k}={v}\n" for k, v in values.items()))
    return path


def test_supabase_is_the_default(tmp_path):
    settings = config.load(SUPABASE, env_file=tmp_path / "none")
    assert settings.sign_in == "supabase"
    assert settings.database_url == (
        "postgresql+psycopg://user:pw@pooler.example:5432/postgres"
    )
    assert settings.supabase_url == "https://project.supabase.co"
    assert settings.supabase_publishable_key == "sb_publishable_abc"
    assert (settings.host, settings.port) == ("0.0.0.0", 8000)


def test_supabase_reads_env_file_and_environment_wins(tmp_path):
    path = env_file(tmp_path, **SUPABASE, PORT="9000")
    settings = config.load({"SUPABASE_PUBLISHABLE_KEY": "from-env"}, env_file=path)
    assert settings.supabase_publishable_key == "from-env"
    assert settings.supabase_url == "https://project.supabase.co"
    assert settings.port == 9000


def test_supabase_names_every_missing_setting(tmp_path):
    path = env_file(tmp_path, SUPABASE_URL="https://project.supabase.co")
    with pytest.raises(config.SettingsError) as error:
        config.load({"DATABASE_URL": "  "}, env_file=path)
    message = str(error.value)
    assert "DATABASE_URL" in message
    assert "SUPABASE_PUBLISHABLE_KEY" in message
    assert "SUPABASE_URL" not in message.split(":")[1]


def test_local_ignores_supabase_settings_and_env_file(tmp_path):
    path = env_file(tmp_path, **SUPABASE)
    environ = {
        "ACCOUNTABLE_SIGN_IN": "local",
        "ACCOUNTABLE_DB": str(tmp_path / "x.db"),
        "ACCOUNTABLE_API_PORT": "8100",
        **SUPABASE,
    }
    settings = config.load(environ, env_file=path)
    assert settings.is_local
    assert settings.database_url == config.sqlite_url(tmp_path / "x.db")
    assert settings.supabase_url is None
    assert (settings.host, settings.port) == ("127.0.0.1", 8100)


def test_local_defaults_to_the_data_folder(tmp_path):
    settings = config.load({"ACCOUNTABLE_SIGN_IN": "local"}, env_file=tmp_path / "none")
    assert settings.database_url == config.sqlite_url(
        config.REPO_ROOT / "data" / "accountable.db"
    )


def test_local_refuses_to_run_on_render():
    with pytest.raises(config.SettingsError, match="Render"):
        config.load({"ACCOUNTABLE_SIGN_IN": "local", "RENDER": "true"})


def test_unknown_mode_is_refused():
    with pytest.raises(config.SettingsError, match="local or supabase"):
        config.load({"ACCOUNTABLE_SIGN_IN": "nobody"})


@pytest.mark.parametrize(
    ("given", "used"),
    [
        ("postgresql://u@h/d", "postgresql+psycopg://u@h/d"),
        ("postgres://u@h/d", "postgresql+psycopg://u@h/d"),
        ("postgresql+psycopg://u@h/d", "postgresql+psycopg://u@h/d"),
    ],
)
def test_postgres_url_names_the_driver(given, used):
    assert config.postgres_url(given) == used


# The Copilot's settings (concern 32, R95)

LOCAL = {"ACCOUNTABLE_SIGN_IN": "local"}
OPENROUTER = {"OPENROUTER_API_KEY": "sk-or-v1-file", "OPENROUTER_MODEL": "some/model"}


@pytest.mark.parametrize("environ", [LOCAL, SUPABASE])
def test_both_modes_read_the_openrouter_settings_from_env_file(tmp_path, environ):
    path = env_file(tmp_path, **SUPABASE, **OPENROUTER)
    settings = config.load(environ, env_file=path)
    assert settings.openrouter_api_key == "sk-or-v1-file"
    assert settings.openrouter_model == "some/model"


@pytest.mark.parametrize("environ", [LOCAL, SUPABASE])
def test_the_environment_wins_over_env_file_for_openrouter(tmp_path, environ):
    path = env_file(tmp_path, **SUPABASE, **OPENROUTER)
    given = {**environ, "OPENROUTER_API_KEY": "sk-or-v1-env", "OPENROUTER_MODEL": "m2"}
    settings = config.load(given, env_file=path)
    assert settings.openrouter_api_key == "sk-or-v1-env"
    assert settings.openrouter_model == "m2"


def test_local_reads_nothing_else_from_env_file(tmp_path):
    path = env_file(
        tmp_path, **SUPABASE, **OPENROUTER, ACCOUNTABLE_DB=str(tmp_path / "f.db")
    )
    settings = config.load({**LOCAL, "ACCOUNTABLE_DB": str(tmp_path / "x.db")}, path)
    assert settings.database_url == config.sqlite_url(tmp_path / "x.db")
    assert settings.supabase_url is None
    assert settings.supabase_publishable_key is None


def test_the_base_url_comes_from_the_environment_only(tmp_path):
    path = env_file(tmp_path, OPENROUTER_BASE_URL="http://from-file")
    assert config.load(LOCAL, env_file=path).openrouter_base_url == (
        "https://openrouter.ai/api/v1"
    )
    given = {**LOCAL, "OPENROUTER_BASE_URL": "http://127.0.0.1:9/api/v1/"}
    assert config.load(given, env_file=path).openrouter_base_url == (
        "http://127.0.0.1:9/api/v1"
    )


def test_without_openrouter_settings(tmp_path):
    settings = config.load(LOCAL, env_file=tmp_path / "none")
    assert settings.openrouter_api_key is None
    assert settings.openrouter_model == "openrouter/free"
    assert settings.openrouter_base_url == "https://openrouter.ai/api/v1"


def test_local_settings_for_tests_never_hold_a_key(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-or-v1-real")
    assert config.local(tmp_path / "x.db").openrouter_api_key is None
