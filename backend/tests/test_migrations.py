"""The migrations that run at every start (R77, R79)."""

from alembic import command
from sqlalchemy import MetaData, insert, inspect, select

from accountable import config, db, migrate


def engine_at(tmp_path, name="t.db"):
    return db.make_engine(config.sqlite_url(tmp_path / name))


def columns(engine, table: str) -> set[str]:
    return {c["name"] for c in inspect(engine).get_columns(table)}


def pre_change_database(engine) -> None:
    """A database as Accountable made it before migrations existed: the first
    migration's tables, some records, and no record of any migration."""
    alembic_config = migrate._config()
    with engine.begin() as conn:
        alembic_config.attributes["connection"] = conn
        command.upgrade(alembic_config, migrate.FIRST)
        old = MetaData()
        old.reflect(conn)
        old.tables["alembic_version"].drop(conn)
        orgs, people = old.tables["organizations"], old.tables["contacts"]
        org = conn.execute(insert(orgs).values(name="Acme")).inserted_primary_key[0]
        conn.execute(
            insert(people),
            [
                {"name": "Ann", "status": "lead", "organization_id": org},
                {"name": "Bo", "status": "customer", "organization_id": org},
                {"name": "Cy", "status": "lead", "organization_id": None},
            ],
        )


def test_an_empty_database_gets_every_table_and_is_new(tmp_path):
    engine = engine_at(tmp_path)
    assert migrate.prepare_database(engine) is True
    tables = set(inspect(engine).get_table_names())
    assert tables >= {
        "organizations",
        "contacts",
        "deals",
        "activities",
        "users",
        "alembic_version",
    }
    assert columns(engine, "deals") >= {"created_by", "updated_by"}


def test_running_again_changes_nothing_and_is_not_new(tmp_path):
    engine = engine_at(tmp_path)
    migrate.prepare_database(engine)
    assert migrate.prepare_database(engine) is False


def test_migrations_match_the_code(tmp_path):
    """The migrated tables have every column db.py defines, and no others."""
    migrated = engine_at(tmp_path, "migrated.db")
    migrate.prepare_database(migrated)
    for table in db.metadata.sorted_tables:
        assert columns(migrated, table.name) == set(table.c.keys()), table.name


def test_a_database_from_before_migrations_keeps_its_records(tmp_path):
    engine = engine_at(tmp_path)
    pre_change_database(engine)
    with engine.connect() as conn:
        before = conn.execute(select(db.contacts.c.id, db.contacts.c.organization_id))
        before = sorted(before.all())

    assert migrate.prepare_database(engine) is False  # not new: not reseeded

    assert columns(engine, "organizations") >= {"created_by", "updated_by"}
    with engine.connect() as conn:
        after = conn.execute(select(db.contacts.c.id, db.contacts.c.organization_id))
        assert sorted(after.all()) == before  # links to organizations kept
        assert conn.execute(select(db.contacts.c.created_by)).scalars().all() == [
            None
        ] * len(before)


def test_postgres_switches_on_row_level_security_for_every_table():
    sql = migrate.offline_sql("postgresql+psycopg://user@host/db")
    for table in (
        "organizations",
        "contacts",
        "deals",
        "activities",
        "users",
        "alembic_version",
    ):
        assert f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY" in sql
    assert "CREATE POLICY" not in sql  # no policies: the Data API sees nothing
    assert "done BOOLEAN DEFAULT false NOT NULL" in sql
