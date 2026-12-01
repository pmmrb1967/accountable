"""Dashboard figures: R43–R49. Computed from the data on every request."""

from datetime import date, timedelta
from typing import TypedDict

from fastapi import APIRouter
from sqlalchemy import Connection, and_, select

from accountable import queries as q
from accountable import rules
from accountable.db import activities, deals

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

FOLLOW_UP_WINDOW_DAYS = 14  # spec concern 10
RECENT_LIMIT = 10
MONTH_LABELS = (
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
)


def _last_twelve_months(today: date) -> list[tuple[int, int]]:
    """(year, month) pairs, oldest first, ending with today's month."""
    months = []
    year, month = today.year, today.month
    for _ in range(12):
        months.append((year, month))
        year, month = (year, month - 1) if month > 1 else (year - 1, 12)
    return list(reversed(months))


class StageTotals(TypedDict):
    stage: str
    count: int
    value: int
    expected_revenue: int


def _follow_ups(conn: Connection, where) -> list[dict]:
    query = (
        q.activity_select()
        .where(
            and_(
                activities.c.follow_up_date.isnot(None),
                activities.c.done.is_(False),
                where,
            )
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    return [dict(r._mapping) for r in conn.execute(query)]


@router.get("")
def dashboard(conn: Connection = q.Conn, today: date = q.Today):
    all_deals = [
        dict(r._mapping)
        for r in conn.execute(
            select(
                deals.c.stage, deals.c.value, deals.c.probability, deals.c.close_date
            )
        )
    ]

    stages: list[StageTotals] = []
    for stage in rules.STAGES:
        in_stage = [d for d in all_deals if d["stage"] == stage]
        stages.append(
            {
                "stage": stage,
                "count": len(in_stage),
                "value": sum(d["value"] for d in in_stage),
                "expected_revenue": sum(
                    rules.expected_revenue(d["value"], d["probability"])
                    for d in in_stage
                ),
            }
        )
    by_stage = {s["stage"]: s for s in stages}
    open_totals = [by_stage[s] for s in rules.OPEN_STAGES]

    won = [d for d in all_deals if d["stage"] == "won" and d["close_date"] is not None]
    months = []
    for year, month in _last_twelve_months(today):
        in_month = [
            d
            for d in won
            if (d["close_date"].year, d["close_date"].month) == (year, month)
        ]
        months.append(
            {
                "month": f"{year}-{month:02d}",
                "label": MONTH_LABELS[month - 1],
                "won_count": len(in_month),
                "won_value": sum(d["value"] for d in in_month),
            }
        )

    # Cumulative funnel (concern 3): a deal counts in its stage and every open stage before it.
    funnel = []
    value = count = 0
    for stage in reversed(rules.OPEN_STAGES + ("won",)):
        value += by_stage[stage]["value"]
        count += by_stage[stage]["count"]
        funnel.append({"stage": stage, "value": value, "count": count})
    funnel.reverse()

    follow_ups = {
        "overdue": _follow_ups(conn, activities.c.follow_up_date < today),
        "today": _follow_ups(conn, activities.c.follow_up_date == today),
        "soon": _follow_ups(
            conn,
            and_(
                activities.c.follow_up_date > today,
                activities.c.follow_up_date
                <= today + timedelta(days=FOLLOW_UP_WINDOW_DAYS),
            ),
        ),
    }
    recent = [
        dict(r._mapping)
        for r in conn.execute(q.newest_first(q.activity_select()).limit(RECENT_LIMIT))
    ]

    return {
        "today": today,
        "tiles": {
            "open_value": sum(s["value"] for s in open_totals),
            "open_count": sum(s["count"] for s in open_totals),
            "expected_revenue": sum(s["expected_revenue"] for s in open_totals),
            "won_this_month_value": months[-1]["won_value"],
            "won_this_month_count": months[-1]["won_count"],
            "overdue_follow_ups": len(follow_ups["overdue"]),
            "due_today_follow_ups": len(follow_ups["today"]),
            "late_deals": sum(
                1
                for d in all_deals
                if rules.is_late(d["stage"], d["close_date"], today)
            ),
        },
        "stages": stages,
        "months": months,
        "funnel": funnel,
        "follow_ups": follow_ups,
        "recent": recent,
    }
