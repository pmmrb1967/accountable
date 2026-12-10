from datetime import datetime

import pytest
from sqlalchemy import func, insert, select
from sqlalchemy.exc import IntegrityError

from accountable import config, db


@pytest.fixture
def engine(tmp_path):
    engine = db.make_engine(config.sqlite_url(tmp_path / "t.db"))
    db.create_tables(engine)
    return engine


def test_records_say_who_added_and_changed_them(engine):
    for table in (db.organizations, db.contacts, db.deals, db.activities):
        for name in db.PEOPLE_COLUMNS:
            [link] = table.c[name].foreign_keys
            assert link.column is db.users.c.id
            assert link.ondelete == "SET NULL"
    assert set(db.users.c.keys()) >= {"id", "email", "name"}


def test_sqlite_lower_knows_every_letter(engine):
    # Postgres's lower() does; SQLite's own only knows English letters (concern 20).
    with engine.connect() as conn:
        assert (
            conn.execute(select(func.lower("ÉMILE Ørsted"))).scalar() == "émile ørsted"
        )
        assert conn.execute(select(func.lower(None))).scalar() is None


def test_foreign_keys_are_enforced(engine):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            insert(db.contacts).values(name="Ann", status="lead", organization_id=999)
        )


def test_deleting_organization_unlinks_contacts_and_deals(engine):
    with engine.begin() as conn:
        org = conn.execute(
            insert(db.organizations).values(name="Acme")
        ).inserted_primary_key[0]
        conn.execute(
            insert(db.contacts).values(name="Ann", status="lead", organization_id=org)
        )
        conn.execute(
            insert(db.deals).values(
                name="D",
                value=1,
                stage="new",
                probability=10,
                position=0,
                organization_id=org,
            )
        )
        conn.execute(db.organizations.delete())
        assert conn.execute(select(db.contacts.c.organization_id)).scalar_one() is None
        assert conn.execute(select(db.deals.c.organization_id)).scalar_one() is None


def test_deleting_deal_deletes_its_activities(engine):
    with engine.begin() as conn:
        deal = conn.execute(
            insert(db.deals).values(
                name="D", value=1, stage="new", probability=10, position=0
            )
        ).inserted_primary_key[0]
        conn.execute(
            insert(db.activities).values(
                type="note",
                deal_id=deal,
                description="x",
                occurred_at=datetime(2026, 11, 1),
            )
        )
        conn.execute(db.deals.delete())
        assert conn.execute(select(db.activities)).first() is None


def test_activity_needs_a_contact_or_deal(engine):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            insert(db.activities).values(
                type="note", description="x", occurred_at=datetime(2026, 11, 1)
            )
        )


def test_stage_must_be_known(engine):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            insert(db.deals).values(
                name="D", value=1, stage="maybe", probability=10, position=0
            )
        )
