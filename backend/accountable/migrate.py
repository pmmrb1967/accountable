"""Brings a database up to date with the migrations, from the code (R77)."""

import io
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, inspect

from accountable import db

MIGRATIONS = Path(__file__).parent / "migrations"
FIRST = "0001"


def _config() -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS))
    return config


def prepare_database(engine: Engine) -> bool:
    """Runs every migration not yet run. Returns True when it created the tables, so
    the caller knows the database is new and can seed it (R5).

    A database made before migrations existed has the tables but no record of what
    ran; it's marked as at the first migration and brought up to date from there.
    """
    with engine.begin() as conn:
        found = inspect(conn)
        had_tables = found.has_table(db.organizations.name)
        had_record = found.has_table("alembic_version")
        config = _config()
        config.attributes["connection"] = conn
        if had_tables and not had_record:
            command.stamp(config, FIRST)
        command.upgrade(config, "head")
    return not had_tables


def offline_sql(url: str) -> str:
    """The SQL every migration would run on the database at `url`, without one."""
    config = _config()
    config.set_main_option("sqlalchemy.url", url)
    config.output_buffer = io.StringIO()
    command.upgrade(config, "head", sql=True)
    return config.output_buffer.getvalue()
