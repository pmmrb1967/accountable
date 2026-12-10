"""Organizations: R8, R18, R21, R30."""

from datetime import date

from fastapi import APIRouter, Response
from sqlalchemy import Connection, func, or_, select, update

from accountable import queries as q
from accountable import rules
from accountable.auth import Me, Person
from accountable.db import activities, contacts, deals, insert_row, organizations
from accountable.schemas import (
    OrganizationDetail,
    OrganizationIn,
    OrganizationOut,
    OrganizationPatch,
    OrganizationRow,
)

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


def _get(conn: Connection, org_id: int) -> dict:
    by, join_by = q.people(organizations)
    row = conn.execute(
        select(organizations, *by)
        .select_from(join_by(organizations))
        .where(organizations.c.id == org_id)
    ).first()
    if row is None:
        raise q.not_found("Organization")
    return dict(row._mapping)


@router.get("", response_model=list[OrganizationRow])
def list_organizations(conn: Connection = q.Conn):
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("n"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    open_deals = (
        select(
            deals.c.organization_id,
            func.count().label("n"),
            func.sum(deals.c.value).label("value"),
        )
        .where(deals.c.stage.in_(rules.OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    by, join_by = q.people(organizations)
    query = (
        select(
            organizations,
            func.coalesce(contact_counts.c.n, 0).label("contact_count"),
            func.coalesce(open_deals.c.n, 0).label("open_deal_count"),
            func.coalesce(open_deals.c.value, 0).label("open_value"),
            *by,
        )
        .select_from(
            join_by(
                organizations.outerjoin(
                    contact_counts,
                    contact_counts.c.organization_id == organizations.c.id,
                ).outerjoin(
                    open_deals, open_deals.c.organization_id == organizations.c.id
                )
            )
        )
        .order_by(organizations.c.name, organizations.c.id)
    )
    return [dict(r._mapping) for r in conn.execute(query)]


@router.post("", response_model=OrganizationOut, status_code=201)
def create_organization(
    body: OrganizationIn, conn: Connection = q.Conn, me: Person = Me
):
    new_id = insert_row(conn, organizations, **body.model_dump(), created_by=me.id)
    return _get(conn, new_id)


@router.get("/{org_id}", response_model=OrganizationDetail)
def get_organization(org_id: int, conn: Connection = q.Conn, today: date = q.Today):
    org = _get(conn, org_id)
    contact_ids = select(contacts.c.id).where(contacts.c.organization_id == org_id)
    deal_ids = select(deals.c.id).where(deals.c.organization_id == org_id)
    return {
        **org,
        "contacts": q.list_contacts(conn, contacts.c.organization_id == org_id),
        "deals": q.list_deals(conn, today, deals.c.organization_id == org_id),
        "timeline": q.timeline(
            conn,
            or_(
                activities.c.contact_id.in_(contact_ids),
                activities.c.deal_id.in_(deal_ids),
            ),
        ),
    }


@router.patch("/{org_id}", response_model=OrganizationOut)
def update_organization(
    org_id: int, body: OrganizationPatch, conn: Connection = q.Conn, me: Person = Me
):
    _get(conn, org_id)
    data = q.changes_from(body, required=("name",))
    if data:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == org_id)
            .values(**data, updated_by=me.id)
        )
    return _get(conn, org_id)


@router.get("/{org_id}/delete-impact")
def organization_delete_impact(org_id: int, conn: Connection = q.Conn):
    _get(conn, org_id)
    return {
        "contacts": q.count(conn, contacts, contacts.c.organization_id == org_id),
        "deals": q.count(conn, deals, deals.c.organization_id == org_id),
    }


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, conn: Connection = q.Conn):
    _get(conn, org_id)
    # ON DELETE SET NULL keeps contacts and deals with no organization (R30).
    conn.execute(organizations.delete().where(organizations.c.id == org_id))
    return Response(status_code=204)
