"""Shared queries and helpers for the routers (SQLAlchemy Core only)."""

from collections.abc import Iterator
from datetime import date
from typing import Any

from fastapi import Depends, HTTPException, Request
from sqlalchemy import ColumnElement, Connection, Table, func, literal, select

from accountable import rules
from accountable.db import activities, contacts, deals, organizations, users


def get_conn(request: Request) -> Iterator[Connection]:
    """One transaction per request."""
    with request.app.state.engine.begin() as conn:
        yield conn


def get_today(today: date | None = None) -> date:
    """The browser sends its local date; fall back to the server's (spec concern 11)."""
    return today or date.today()


Conn = Depends(get_conn)
Today = Depends(get_today)


def not_found(what: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"{what} not found")


def invalid(message: str) -> HTTPException:
    return HTTPException(status_code=422, detail=message)


def ensure_linked(
    conn: Connection, table: Table, row_id: int | None, what: str
) -> None:
    """422 when a link points at a record that doesn't exist."""
    if row_id is None:
        return
    if conn.execute(select(table.c.id).where(table.c.id == row_id)).first() is None:
        raise invalid(f"{what} not found")


def changes_from(patch: Any, required: tuple[str, ...] = ()) -> dict[str, Any]:
    """Fields the request actually sent. Sending null for a required field is an error."""
    data = patch.model_dump(exclude_unset=True)
    for field in required:
        if field in data and data[field] is None:
            raise invalid(f"{field} can't be empty")
    return data


# Who added and last changed a record (R69, R80, R81)

SAMPLE_DATA = "Sample data"


def people(table: Table):
    """Columns naming who added and last changed rows of `table`, and a function that
    joins what they need onto a FROM clause. A person shows by their display name, or
    their email when they have none; no author means the sample data (concern 25).
    `updated_by_name` is empty until the record's first change."""
    added = users.alias(f"{table.name}_added_by")
    changed = users.alias(f"{table.name}_changed_by")
    columns = (
        func.coalesce(added.c.name, added.c.email, literal(SAMPLE_DATA)).label(
            "created_by_name"
        ),
        func.coalesce(changed.c.name, changed.c.email).label("updated_by_name"),
    )

    def join(source):
        return source.outerjoin(added, table.c.created_by == added.c.id).outerjoin(
            changed, table.c.updated_by == changed.c.id
        )

    return columns, join


# Deals

_deal_org = organizations.alias("deal_org")
_deal_contact = contacts.alias("deal_contact")


def deal_select():
    by, join_by = people(deals)
    return select(
        deals,
        _deal_org.c.name.label("organization_name"),
        _deal_contact.c.name.label("contact_name"),
        *by,
    ).select_from(
        join_by(
            deals.outerjoin(
                _deal_org, deals.c.organization_id == _deal_org.c.id
            ).outerjoin(_deal_contact, deals.c.contact_id == _deal_contact.c.id)
        )
    )


def deal_out(row: Any, today: date) -> dict[str, Any]:
    data = dict(row._mapping)
    data["is_late"] = rules.is_late(data["stage"], data["close_date"], today)
    data["expected_revenue"] = rules.expected_revenue(
        data["value"], data["probability"]
    )
    return data


def list_deals(
    conn: Connection, today: date, where: ColumnElement | None = None
) -> list[dict]:
    query = deal_select().order_by(deals.c.name, deals.c.id)
    if where is not None:
        query = query.where(where)
    return [deal_out(r, today) for r in conn.execute(query)]


def get_deal(conn: Connection, deal_id: int, today: date) -> dict[str, Any]:
    row = conn.execute(deal_select().where(deals.c.id == deal_id)).first()
    if row is None:
        raise not_found("Deal")
    return deal_out(row, today)


def top_position(conn: Connection, stage: str) -> float:
    lowest = conn.execute(
        select(func.min(deals.c.position)).where(deals.c.stage == stage)
    ).scalar()
    return rules.position_between(None, lowest)


# Contacts

_contact_org = organizations.alias("contact_org")


def contact_select():
    by, join_by = people(contacts)
    return select(
        contacts, _contact_org.c.name.label("organization_name"), *by
    ).select_from(
        join_by(
            contacts.outerjoin(
                _contact_org, contacts.c.organization_id == _contact_org.c.id
            )
        )
    )


def list_contacts(conn: Connection, where: ColumnElement | None = None) -> list[dict]:
    query = contact_select().order_by(contacts.c.name, contacts.c.id)
    if where is not None:
        query = query.where(where)
    return [dict(r._mapping) for r in conn.execute(query)]


def get_contact(conn: Connection, contact_id: int) -> dict[str, Any]:
    row = conn.execute(contact_select().where(contacts.c.id == contact_id)).first()
    if row is None:
        raise not_found("Contact")
    return dict(row._mapping)


# Activities

_act_contact = contacts.alias("act_contact")
_act_deal = deals.alias("act_deal")
_act_deal_org = organizations.alias("act_deal_org")
_act_contact_org = organizations.alias("act_contact_org")


def activity_select():
    by, join_by = people(activities)
    return select(
        activities,
        _act_contact.c.name.label("contact_name"),
        _act_deal.c.name.label("deal_name"),
        func.coalesce(_act_deal_org.c.name, _act_contact_org.c.name).label(
            "organization_name"
        ),
        *by,
    ).select_from(
        join_by(
            activities.outerjoin(
                _act_contact, activities.c.contact_id == _act_contact.c.id
            )
            .outerjoin(_act_deal, activities.c.deal_id == _act_deal.c.id)
            .outerjoin(_act_deal_org, _act_deal.c.organization_id == _act_deal_org.c.id)
            .outerjoin(
                _act_contact_org,
                _act_contact.c.organization_id == _act_contact_org.c.id,
            )
        )
    )


def newest_first(query):
    return query.order_by(activities.c.occurred_at.desc(), activities.c.id.desc())


def timeline(conn: Connection, where: ColumnElement) -> list[dict]:
    return [
        dict(r._mapping)
        for r in conn.execute(newest_first(activity_select().where(where)))
    ]


def get_activity(conn: Connection, activity_id: int) -> dict[str, Any]:
    row = conn.execute(activity_select().where(activities.c.id == activity_id)).first()
    if row is None:
        raise not_found("Activity")
    return dict(row._mapping)


def count(conn: Connection, table: Table, where: ColumnElement) -> int:
    return conn.execute(
        select(func.count()).select_from(table).where(where)
    ).scalar_one()
