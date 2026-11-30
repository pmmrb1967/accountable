from datetime import datetime

import pytest
from sqlalchemy import insert, select
from sqlalchemy.exc import IntegrityError

from accountable import db


@pytest.fixture
def engine(tmp_path):
    engine = db.make_engine(tmp_path / "t.db")
    db.create_tables(engine)
    return engine


def test_database_is_new_until_tables_exist(tmp_path):
    engine = db.make_engine(tmp_path / "fresh.db")
    assert db.is_new(engine)
    db.create_tables(engine)
    assert not db.is_new(engine)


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
