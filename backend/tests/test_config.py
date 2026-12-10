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
