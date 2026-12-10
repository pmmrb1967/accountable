"""The top bar's search: R71–R74."""

from fastapi import APIRouter, Query
from sqlalchemy import Connection, Table, case, func, select

from accountable import queries as q
from accountable.db import contacts, deals, organizations
from accountable.schemas import SearchOut

router = APIRouter(prefix="/api/search", tags=["search"])

LIMIT = 5


def _find(conn: Connection, table: Table, text: str, *details, source=None) -> list:
    """Up to LIMIT rows whose name contains `text`, ignoring case the same way on SQLite
    and Postgres (concern 20): names starting with it first, then in name order.
    `%`, `_` and the escape character in `text` match only themselves."""
    name = func.lower(table.c.name)
    query = (
        select(table.c.id, table.c.name, *details)
        .select_from(source if source is not None else table)
        .where(name.contains(text, autoescape=True))
        .order_by(
            case((name.startswith(text, autoescape=True), 0), else_=1),
            table.c.name,
            table.c.id,
        )
        .limit(LIMIT)
    )
    return [dict(r._mapping) for r in conn.execute(query)]


@router.get("", response_model=SearchOut)
def search(text: str = Query("", alias="q"), conn: Connection = q.Conn):
    wanted = text.strip().lower()
    if not wanted:
        return {"organizations": [], "contacts": [], "deals": []}
    contact_org = organizations.alias("contact_org")
    deal_org = organizations.alias("deal_org")
    return {
        "organizations": _find(conn, organizations, wanted, organizations.c.industry),
        "contacts": _find(
            conn,
            contacts,
            wanted,
            contact_org.c.name.label("organization_name"),
            source=contacts.outerjoin(
                contact_org, contacts.c.organization_id == contact_org.c.id
            ),
        ),
        "deals": _find(
            conn,
            deals,
            wanted,
            deal_org.c.name.label("organization_name"),
            deals.c.stage,
            source=deals.outerjoin(deal_org, deals.c.organization_id == deal_org.c.id),
        ),
    }
