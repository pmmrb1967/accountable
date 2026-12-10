"""Contacts: R9, R18, R22, R31."""

from datetime import date

from fastapi import APIRouter, Response
from sqlalchemy import Connection, and_, update

from accountable import queries as q
from accountable.auth import Me, Person
from accountable.db import activities, contacts, deals, insert_row, organizations
from accountable.schemas import (
    ContactDetail,
    ContactIn,
    ContactOut,
    ContactPatch,
    Status,
)

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("", response_model=list[ContactOut])
def list_contacts(status: Status | None = None, conn=q.Conn):
    return q.list_contacts(conn, contacts.c.status == status if status else None)


@router.post("", response_model=ContactOut, status_code=201)
def create_contact(body: ContactIn, conn: Connection = q.Conn, me: Person = Me):
    q.ensure_linked(conn, organizations, body.organization_id, "Organization")
    new_id = insert_row(conn, contacts, **body.model_dump(), created_by=me.id)
    return q.get_contact(conn, new_id)


@router.get("/{contact_id}", response_model=ContactDetail)
def get_contact(contact_id: int, conn: Connection = q.Conn, today: date = q.Today):
    contact = q.get_contact(conn, contact_id)
    return {
        **contact,
        "deals": q.list_deals(conn, today, deals.c.contact_id == contact_id),
        "timeline": q.timeline(conn, activities.c.contact_id == contact_id),
    }


@router.patch("/{contact_id}", response_model=ContactOut)
def update_contact(
    contact_id: int, body: ContactPatch, conn: Connection = q.Conn, me: Person = Me
):
    q.get_contact(conn, contact_id)
    data = q.changes_from(body, required=("name", "status"))
    q.ensure_linked(conn, organizations, data.get("organization_id"), "Organization")
    if data:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(**data, updated_by=me.id)
        )
    return q.get_contact(conn, contact_id)


@router.get("/{contact_id}/delete-impact")
def contact_delete_impact(contact_id: int, conn: Connection = q.Conn):
    q.get_contact(conn, contact_id)
    mine = activities.c.contact_id == contact_id
    return {
        "activities": q.count(conn, activities, mine),
        "activities_on_deals": q.count(
            conn, activities, and_(mine, activities.c.deal_id.isnot(None))
        ),
        "deals": q.count(conn, deals, deals.c.contact_id == contact_id),
    }


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Connection = q.Conn):
    q.get_contact(conn, contact_id)
    # ON DELETE CASCADE removes their activities; SET NULL unlinks their deals (R31).
    conn.execute(contacts.delete().where(contacts.c.id == contact_id))
    return Response(status_code=204)
