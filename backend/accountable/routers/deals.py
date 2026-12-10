"""Deals: R10, R18, R23, R29, R32–R36, R39."""

from datetime import date, datetime

from fastapi import APIRouter, Response
from sqlalchemy import Connection, insert, select, update

from accountable import queries as q
from accountable import rules
from accountable.auth import Me, Person
from accountable.db import activities, contacts, deals, insert_row, organizations
from accountable.schemas import DealDetail, DealIn, DealMove, DealOut, DealPatch

router = APIRouter(prefix="/api/deals", tags=["deals"])


def _log_stage_change(
    conn: Connection, deal_id: int, from_stage: str, to_stage: str, me: Person
) -> None:
    """The timeline entry for a change of stage (R29), added by whoever changed it
    (R69). Linked to the deal only (concern 5)."""
    conn.execute(
        insert(activities).values(
            created_by=me.id,
            type=rules.STAGE_CHANGE,
            deal_id=deal_id,
            description=rules.stage_change_text(from_stage, to_stage),
            occurred_at=datetime.now(),
            from_stage=from_stage,
            to_stage=to_stage,
        )
    )


def _change_stage(
    conn: Connection,
    deal: dict,
    new_stage: str,
    today: date,
    probability: int | None,
    me: Person,
) -> dict:
    """Apply the stage rules and log the change. Returns the field updates."""
    changes = rules.apply_stage_change(deal, new_stage, today, probability)
    if "stage" in changes:
        _log_stage_change(conn, deal["id"], deal["stage"], new_stage, me)
    return changes


@router.get("", response_model=list[DealOut])
def list_deals(conn: Connection = q.Conn, today: date = q.Today):
    return q.list_deals(conn, today)


@router.post("", response_model=DealOut, status_code=201)
def create_deal(
    body: DealIn, conn: Connection = q.Conn, today: date = q.Today, me: Person = Me
):
    q.ensure_linked(conn, organizations, body.organization_id, "Organization")
    q.ensure_linked(conn, contacts, body.contact_id, "Contact")
    data = body.model_dump()
    if data["probability"] is None:
        data["probability"] = rules.STAGE_PROBABILITY[data["stage"]]
    if data["stage"] in rules.CLOSED_STAGES and data["close_date"] is None:
        # Created as Won or Lost: it closed today unless a date is given (R34), so a
        # win reaches the dashboard, which counts wins by close date (R44).
        data["close_date"] = today
    data["position"] = q.top_position(conn, data["stage"])
    new_id = insert_row(conn, deals, **data, created_by=me.id)
    return q.get_deal(conn, new_id, today)


@router.get("/{deal_id}", response_model=DealDetail)
def get_deal(deal_id: int, conn: Connection = q.Conn, today: date = q.Today):
    deal = q.get_deal(conn, deal_id, today)
    return {**deal, "timeline": q.timeline(conn, activities.c.deal_id == deal_id)}


@router.patch("/{deal_id}", response_model=DealOut)
def update_deal(
    deal_id: int,
    body: DealPatch,
    conn: Connection = q.Conn,
    today: date = q.Today,
    me: Person = Me,
):
    deal = q.get_deal(conn, deal_id, today)
    data = q.changes_from(body, required=("name", "value", "stage", "probability"))
    q.ensure_linked(conn, organizations, data.get("organization_id"), "Organization")
    q.ensure_linked(conn, contacts, data.get("contact_id"), "Contact")
    if "stage" in data:
        stage_changes = _change_stage(
            conn, deal, data.pop("stage"), today, data.pop("probability", None), me
        )
        if "stage" in stage_changes:
            stage_changes["position"] = q.top_position(conn, stage_changes["stage"])
            # A close date given in the same edit wins over today's date (the form only
            # sends it when the user changed it). An empty one doesn't stop Won or Lost
            # setting today (R34).
            if data.get("close_date") is not None:
                stage_changes.pop("close_date", None)
            elif "close_date" in stage_changes:
                data.pop("close_date", None)
        data.update(stage_changes)
    if data:
        conn.execute(
            update(deals).where(deals.c.id == deal_id).values(**data, updated_by=me.id)
        )
    return q.get_deal(conn, deal_id, today)


@router.post("/{deal_id}/move", response_model=DealOut)
def move_deal(
    deal_id: int,
    body: DealMove,
    conn: Connection = q.Conn,
    today: date = q.Today,
    me: Person = Me,
):
    """Drop a card on the board: change stage (with its rules) and place it between
    before_id (the card above) and after_id (the card below) in that column."""
    deal = q.get_deal(conn, deal_id, today)
    column = [
        r.id
        for r in conn.execute(
            select(deals.c.id, deals.c.position)
            .where(deals.c.stage == body.stage, deals.c.id != deal_id)
            .order_by(deals.c.position, deals.c.id)
        )
    ]
    positions = dict(
        conn.execute(
            select(deals.c.id, deals.c.position).where(deals.c.stage == body.stage)
        ).all()
    )
    for neighbour in (body.before_id, body.after_id):
        if neighbour is not None and neighbour not in column:
            raise q.invalid("Neighbouring card is not in that column")

    if body.before_id is not None:
        index = column.index(body.before_id) + 1
    elif body.after_id is not None:
        index = column.index(body.after_id)
    else:
        index = 0
    prev_pos = positions[column[index - 1]] if index > 0 else None
    next_pos = positions[column[index]] if index < len(column) else None

    changes = _change_stage(conn, deal, body.stage, today, None, me)
    if rules.needs_renumber(prev_pos, next_pos):
        order = column[:index] + [deal_id] + column[index:]
        for pos, card_id in enumerate(order):
            conn.execute(
                update(deals).where(deals.c.id == card_id).values(position=float(pos))
            )
    else:
        changes["position"] = rules.position_between(prev_pos, next_pos)
    # A move is a change, even within a column (R69).
    conn.execute(
        update(deals).where(deals.c.id == deal_id).values(**changes, updated_by=me.id)
    )
    return q.get_deal(conn, deal_id, today)


@router.get("/{deal_id}/delete-impact")
def deal_delete_impact(deal_id: int, conn: Connection = q.Conn, today: date = q.Today):
    q.get_deal(conn, deal_id, today)
    return {"activities": q.count(conn, activities, activities.c.deal_id == deal_id)}


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Connection = q.Conn, today: date = q.Today):
    q.get_deal(conn, deal_id, today)
    # ON DELETE CASCADE removes its activities, stage changes included (R32).
    conn.execute(deals.delete().where(deals.c.id == deal_id))
    return Response(status_code=204)
