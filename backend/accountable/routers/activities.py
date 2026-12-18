"""Activities: R11, R25–R28."""

from datetime import datetime

from fastapi import APIRouter, Response
from sqlalchemy import Connection, select, update

from accountable import queries as q
from accountable import rules
from accountable.auth import Me, Person
from accountable.db import activities, contacts, deals, insert_row
from accountable.schemas import ActivityIn, ActivityOut, ActivityPatch

router = APIRouter(prefix="/api/activities", tags=["activities"])


def _user_activity(conn: Connection, activity_id: int) -> dict:
    activity = q.get_activity(conn, activity_id)
    if activity["type"] == rules.STAGE_CHANGE:
        raise q.invalid("Stage changes are recorded automatically and can't be changed")
    return activity


@router.post("", response_model=ActivityOut, status_code=201)
def create_activity(body: ActivityIn, conn: Connection = q.Conn, me: Person = Me):
    if body.contact_id is None and body.deal_id is None:
        raise q.invalid("An activity needs a contact or a deal")
    q.ensure_linked(conn, contacts, body.contact_id, "Contact")
    q.ensure_linked(conn, deals, body.deal_id, "Deal")
    data = body.model_dump()
    if data["occurred_at"] is None:
        data["occurred_at"] = datetime.now().replace(microsecond=0)
    if data["deal_id"] is not None and data["contact_id"] is None:
        # Logged on a deal: also on the deal's main contact (R26).
        data["contact_id"] = conn.execute(
            select(deals.c.contact_id).where(deals.c.id == data["deal_id"])
        ).scalar()
    new_id = insert_row(conn, activities, **data, created_by=me.id)
    return q.get_activity(conn, new_id)


@router.get("/{activity_id}", response_model=ActivityOut)
def get_activity(activity_id: int, conn: Connection = q.Conn):
    """One activity with its contact's and deal's names, for the Copilot's cards."""
    return q.get_activity(conn, activity_id)


@router.patch("/{activity_id}", response_model=ActivityOut)
def update_activity(
    activity_id: int, body: ActivityPatch, conn: Connection = q.Conn, me: Person = Me
):
    _user_activity(conn, activity_id)
    data = q.changes_from(body, required=("type", "description", "occurred_at", "done"))
    if data:
        # Marking a follow-up done counts as a change too (R69).
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**data, updated_by=me.id)
        )
    return q.get_activity(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Connection = q.Conn):
    _user_activity(conn, activity_id)
    conn.execute(activities.delete().where(activities.c.id == activity_id))
    return Response(status_code=204)
