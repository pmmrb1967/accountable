"""Sample data, built relative to a given day so every screen looks alive (R50–R54).
It has no author: who added it shows as "Sample data" (R85).

Run `python -m accountable.seed --reset` (npm run seed) to wipe the database and refill it.
"""

import argparse
import itertools
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, Engine, insert

from accountable import auth, config, db, migrate, rules

ORGANIZATIONS = [
    (
        "Northwind Logistics",
        "Logistics",
        "Regional freight and last-mile delivery across the Midwest.",
    ),
    ("Harbor Dental Group", "Healthcare", "Eight dental practices on the east coast."),
    ("Bluepeak Retail", "Retail", "Outdoor and sports stores, 40 locations."),
    (
        "Corliss Manufacturing",
        "Manufacturing",
        "Precision metal parts for the automotive trade.",
    ),
    ("Fernway Hotels", "Hospitality", "Boutique hotels in six cities."),
    ("Lumen Health", "Healthcare", "Outpatient clinics and diagnostics."),
    ("Quarry Bank", "Finance", "Community bank with a growing business lending arm."),
    (
        "Tidewell Foods",
        "Food and beverage",
        "Packaged soups and sauces sold to grocery chains.",
    ),
    ("Kestrel Labs", "Software", "Data tooling for research teams."),
    ("Atlas Freight", "Logistics", "Long-haul trucking and warehousing."),
    ("Orchard Software", "Software", "Scheduling software for schools."),
    ("Meridian Clinics", "Healthcare", "Physiotherapy clinics, expanding fast."),
    ("Pinecrest Outfitters", "Retail", "Online and in-store camping gear."),
    ("Silverline Hospitality", "Hospitality", "Conference venues and event catering."),
]

# (name, job title, organization index or None, status)
CONTACTS = [
    ("Marcus Lee", "Operations Director", 0, "customer"),
    ("Hannah Brooks", "Fleet Manager", 0, "qualified"),
    ("Dr. Sofia Alvarez", "Managing Partner", 1, "qualified"),
    ("Ben Carter", "Practice Manager", 1, "lead"),
    ("Olivia Grant", "Head of Retail Operations", 2, "qualified"),
    ("Tom Whitaker", "IT Manager", 2, "lead"),
    ("Dana Whitfield", "Plant Manager", 3, "qualified"),
    ("Raj Patel", "Procurement Lead", 3, "customer"),
    ("Chloe Martin", "General Manager", 4, "qualified"),
    ("Samuel Okafor", "Revenue Manager", 4, "lead"),
    ("Emily Zhang", "Chief Medical Officer", 5, "qualified"),
    ("Jacob Moore", "IT Director", 5, "lead"),
    ("Priya Nair", "Head of Compliance", 6, "qualified"),
    ("Daniel Russo", "VP Business Banking", 6, "customer"),
    ("Grace Kim", "Supply Chain Director", 7, "qualified"),
    ("Luis Romero", "Operations Analyst", 7, "lead"),
    ("Ava Thompson", "Head of Data", 8, "qualified"),
    ("Noah Fischer", "CTO", 8, "customer"),
    ("Ella Johansson", "Warehouse Director", 9, "customer"),
    ("Marcus Bell", "Finance Manager", 9, "qualified"),
    ("Isabel Duarte", "Head of People", 10, "qualified"),
    ("Kevin O'Brien", "Product Lead", 10, "customer"),
    ("Mia Novak", "Clinic Director", 11, "customer"),
    ("Arjun Mehta", "Operations Manager", 11, "customer"),
    ("Lily Hughes", "E-commerce Manager", 12, "customer"),
    ("Oscar Lindqvist", "Store Operations", 12, "lead"),
    ("Zoe Adams", "Events Director", 13, "customer"),
    ("Ryan Foster", "Facilities Manager", 13, "lead"),
    ("Nadia Haddad", "Finance Director", 0, "lead"),
    ("Peter Walsh", "Clinical Operations", 5, "customer"),
    ("Hugo Laurent", "Head of Purchasing", 7, "customer"),
    ("Sara Lindgren", "Branch Manager", 6, "lead"),
    ("Ethan Wright", "Engineering Manager", 8, "lead"),
    ("Fatima Rahman", "COO", 3, "customer"),
    ("Jonas Weber", "Logistics Planner", 9, "lead"),
    ("Maya Singh", "Founder", None, "lead"),
    ("Leo Bianchi", "Consultant", None, "lead"),
    ("Ruth Ellison", "Independent Buyer", None, "lead"),
    ("Caleb Turner", "Owner", None, "qualified"),
    ("Amara Obi", "Operations Lead", 4, "customer"),
]

# Open deals: (name, organization index, contact index, stage, value, days from today to close)
OPEN_DEALS = [
    ("Fleet tracking", 0, 1, "new", 24000, 49),
    ("Imaging upgrade", 1, 2, "new", 8500, 23),
    ("POS rollout", 2, 4, "new", 36000, 75),
    ("Clinic expansion pilot", 11, 23, "new", 15000, 96),
    ("Consulting retainer", None, 38, "new", 6000, 40),
    ("ERP pilot", 3, 6, "qualified", 72000, 52),
    ("Booking portal", 4, 8, "qualified", 45500, -7),
    ("Patient analytics", 5, 10, "qualified", 38000, 38),
    ("Driver app", 9, 19, "qualified", 28000, 61),
    ("Staff scheduling", 10, 20, "qualified", 19500, 88),
    ("Event booking system", 13, 26, "qualified", 33000, 110),
    ("Compliance suite", 6, 12, "proposal", 96000, 15),
    ("Supplier portal", 7, 14, "proposal", 52000, -2),
    ("Data platform", 8, 16, "proposal", 41000, 64),
    ("Store analytics", 2, 4, "proposal", 58000, 33),
    ("Online store rebuild", 12, 24, "proposal", 27000, 81),
    ("Contract renewal", 9, 18, "negotiation", 64000, 11),
    ("Team seats", 10, 21, "negotiation", 90000, -8),
    ("Loan origination module", 6, 13, "negotiation", 125000, 26),
    ("Warehouse scanners", 0, 0, "negotiation", 47000, -14),
    ("Lab data migration", 8, 17, "negotiation", 39000, 44),
]

# Won deals: (name, organization index, contact index, value, months ago, day of month)
WON_DEALS = [
    ("Clinic onboarding", 11, 22, 48000, 0, 21),
    ("Loyalty program", 12, 24, 13000, 0, 6),
    ("Warehouse sensors", 9, 18, 84000, 1, 14),
    ("Treasury dashboard", 6, 13, 12000, 1, 3),
    ("Research workspace", 8, 17, 66000, 2, 19),
    ("Parts tracking", 3, 33, 31000, 2, 8),
    ("Summer venue package", 13, 26, 18000, 3, 22),
    ("Route planning", 0, 0, 55000, 3, 9),
    ("School onboarding", 10, 21, 72000, 4, 17),
    ("Kitchen supply contract", 7, 30, 23000, 5, 27),
    ("Physio booking app", 11, 23, 41000, 5, 11),
    ("Card terminals", 2, 4, 29000, 6, 5),
    ("Telehealth pilot", 5, 29, 38000, 7, 24),
    ("Cold chain monitoring", 7, 30, 61000, 8, 13),
    ("Quality inspection", 3, 7, 26000, 9, 18),
    ("Banquet software", 4, 39, 9500, 9, 2),
    ("Mobile app", 12, 24, 22000, 10, 16),
    ("Freight audit", 9, 18, 42000, 11, 20),
]

# Lost deals: (name, organization index, contact index, value, stage reached, days ago)
LOST_DEALS = [
    ("Guest wifi", 13, 27, 22000, "proposal", 24),
    ("Store displays", 2, 5, 18500, "qualified", 41),
    ("Records digitising", 1, 3, 14000, "proposal", 77),
    ("Fleet leasing", 0, 28, 160000, "negotiation", 120),
    ("HR platform", 10, 20, 31000, "qualified", 190),
    ("Packaging redesign", 7, 15, 12000, "new", 260),
]

# User activities: (type, contact index or None, deal name or None, description, days ago, hour,
#                   follow-up in days from today or None, done)
ACTIVITIES = [
    (
        "call",
        6,
        "ERP pilot",
        "Walked through the pilot scope with Dana. Wants a fixed price for phase one.",
        6,
        10,
        -3,
        False,
    ),
    (
        "email",
        8,
        "Booking portal",
        "Sent the first quote. Waiting on their revenue team.",
        12,
        14,
        -2,
        False,
    ),
    (
        "email",
        12,
        "Compliance suite",
        "Shared the pricing summary and the security overview.",
        1,
        16,
        -1,
        False,
    ),
    (
        "call",
        0,
        "Warehouse scanners",
        "Marcus asked for renewal terms on the scanner contract.",
        0,
        9,
        0,
        False,
    ),
    (
        "note",
        16,
        "Data platform",
        "Their data team wants a live demo before the board meeting.",
        3,
        11,
        5,
        False,
    ),
    (
        "call",
        2,
        "Imaging upgrade",
        "Dr. Alvarez is comparing two vendors. Check in after their budget review.",
        4,
        15,
        8,
        False,
    ),
    (
        "email",
        21,
        "Team seats",
        "Sent the revised seat pricing. Legal is reviewing the order form.",
        2,
        13,
        3,
        False,
    ),
    (
        "note",
        14,
        "Supplier portal",
        "Wants supplier onboarding done by the end of Q1.",
        2,
        11,
        12,
        False,
    ),
    (
        "call",
        13,
        "Loan origination module",
        "Daniel confirmed budget sign-off is expected next month.",
        5,
        10,
        21,
        False,
    ),
    (
        "call",
        35,
        None,
        "Intro call. Runs a small chain of bike shops and is curious about the CRM.",
        9,
        16,
        1,
        False,
    ),
    (
        "email",
        4,
        "POS rollout",
        "Sent case studies from two other retail customers.",
        8,
        9,
        None,
        False,
    ),
    (
        "note",
        19,
        "Driver app",
        "Prefers a phased rollout starting with 20 drivers.",
        10,
        12,
        None,
        False,
    ),
    (
        "call",
        20,
        "Staff scheduling",
        "Discovery call. They run three systems for scheduling today.",
        15,
        14,
        None,
        False,
    ),
    (
        "email",
        26,
        "Event booking system",
        "Sent the product overview deck.",
        18,
        10,
        None,
        False,
    ),
    (
        "call",
        24,
        "Online store rebuild",
        "Reviewed the proposal together. Asked for a timeline.",
        7,
        15,
        None,
        False,
    ),
    (
        "note",
        18,
        "Contract renewal",
        "Renewal looks safe. They want a two-year term.",
        13,
        11,
        None,
        False,
    ),
    (
        "call",
        17,
        "Lab data migration",
        "Noah wants the migration done before their audit.",
        6,
        17,
        None,
        False,
    ),
    (
        "email",
        1,
        "Fleet tracking",
        "Introduced ourselves after the logistics expo.",
        11,
        10,
        None,
        False,
    ),
    (
        "note",
        23,
        "Clinic expansion pilot",
        "New clinic opens in February, timing matters.",
        16,
        13,
        None,
        False,
    ),
    (
        "call",
        38,
        "Consulting retainer",
        "Agreed to scope a small retainer.",
        14,
        15,
        None,
        False,
    ),
    (
        "call",
        10,
        "Patient analytics",
        "Emily wants to see the reporting module.",
        20,
        11,
        -12,
        True,
    ),
    (
        "email",
        12,
        "Compliance suite",
        "Sent the first draft of the proposal.",
        24,
        9,
        -18,
        True,
    ),
    (
        "call",
        22,
        "Clinic onboarding",
        "Signed. Kick-off booked for next week.",
        6,
        15,
        None,
        False,
    ),
    (
        "note",
        18,
        "Warehouse sensors",
        "Install went well, they are happy.",
        30,
        10,
        None,
        False,
    ),
    (
        "call",
        13,
        "Treasury dashboard",
        "Closed. Daniel will introduce us to the lending team.",
        50,
        14,
        None,
        False,
    ),
    (
        "email",
        17,
        "Research workspace",
        "Sent the signed order form back.",
        68,
        16,
        None,
        False,
    ),
    (
        "call",
        26,
        "Summer venue package",
        "Confirmed the package for the summer season.",
        98,
        11,
        None,
        False,
    ),
    (
        "note",
        21,
        "School onboarding",
        "Rollout to 30 schools planned over the term.",
        130,
        9,
        None,
        False,
    ),
    (
        "call",
        27,
        "Guest wifi",
        "Lost on price to a local provider.",
        24,
        12,
        None,
        False,
    ),
    (
        "call",
        28,
        "Fleet leasing",
        "They went with their existing bank.",
        120,
        10,
        None,
        False,
    ),
    ("email", 5, None, "Sent a newsletter sign-up confirmation.", 25, 9, None, False),
    ("note", 31, None, "Met at the regional banking conference.", 33, 13, None, False),
    ("call", 32, None, "Quick intro. Not ready until next year.", 45, 15, None, False),
    ("email", 36, None, "Sent the getting started guide.", 19, 10, -40, True),
    ("note", 37, None, "Referred by Mia Novak.", 27, 12, None, False),
    (
        "call",
        29,
        "Telehealth pilot",
        "Pilot results were strong, expanding to two more clinics.",
        200,
        11,
        None,
        False,
    ),
    (
        "email",
        30,
        "Cold chain monitoring",
        "Sent the final contract.",
        240,
        14,
        None,
        False,
    ),
    (
        "note",
        9,
        None,
        "Interested in revenue reporting for next season.",
        40,
        16,
        None,
        False,
    ),
    (
        "call",
        11,
        None,
        "Jacob asked about data hosting in the US.",
        22,
        10,
        None,
        False,
    ),
    ("email", 34, None, "Sent pricing for the warehouse add-on.", 17, 15, None, False),
    (
        "note",
        39,
        None,
        "Very happy with the banquet software so far.",
        60,
        12,
        None,
        False,
    ),
    (
        "call",
        3,
        "Records digitising",
        "They paused the project for this year.",
        77,
        11,
        None,
        False,
    ),
    ("call", 15, None, "Luis wants a call after the holiday rush.", 9, 13, 30, False),
]


def _months_ago(today: date, months: int, day: int) -> date:
    year, month = today.year, today.month - months
    while month < 1:
        month += 12
        year -= 1
    result = date(year, month, min(day, 28))
    return min(result, today)


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute))


def _slug(name: str) -> str:
    return (
        "".join(ch if ch.isalnum() else "-" for ch in name.lower())
        .strip("-")
        .replace("--", "-")
    )


def _insert_stage_changes(
    conn: Connection, deal_id: int, path: list[str], end: datetime
) -> None:
    """Stage-change entries along a path of stages, the last one at `end`."""
    steps = list(itertools.pairwise(path))
    for i, (src, dst) in enumerate(steps):
        when = end - timedelta(days=9 * (len(steps) - 1 - i), hours=i)
        conn.execute(
            insert(db.activities).values(
                type=rules.STAGE_CHANGE,
                deal_id=deal_id,
                description=rules.stage_change_text(src, dst),
                occurred_at=when,
                from_stage=src,
                to_stage=dst,
            )
        )


def _deal(
    conn: Connection,
    contact_ids: list[int],
    org_ids: list[int],
    position: dict,
    **values,
) -> int:
    org = values.pop("org")
    contact = values.pop("contact")
    stage = values["stage"]
    values.update(
        organization_id=org_ids[org] if org is not None else None,
        contact_id=contact_ids[contact] if contact is not None else None,
        probability=rules.STAGE_PROBABILITY[stage],
        position=float(position.get(stage, 0)),
    )
    position[stage] = position.get(stage, 0) + 1
    return db.insert_row(conn, db.deals, **values)


def seed(engine: Engine, today: date) -> None:
    """Insert the sample data into empty tables."""
    with engine.begin() as conn:
        org_ids = [
            db.insert_row(
                conn,
                db.organizations,
                name=name,
                industry=industry,
                notes=notes,
                website=f"https://{_slug(name)}.example",
            )
            for name, industry, notes in ORGANIZATIONS
        ]

        contact_ids = []
        for i, (name, title, org, status) in enumerate(CONTACTS):
            first, last = name.replace("Dr. ", "").split(" ", 1)
            domain = _slug(ORGANIZATIONS[org][0]) if org is not None else "mail"
            contact_ids.append(
                db.insert_row(
                    conn,
                    db.contacts,
                    name=name,
                    job_title=title,
                    status=status,
                    organization_id=org_ids[org] if org is not None else None,
                    email=f"{first.lower()}.{_slug(last)}@{domain}.example",
                    phone=f"+1 555 01{i:02d} {(i * 37) % 100:02d}",
                )
            )

        deal_ids: dict[str, int] = {}
        position: dict[str, int] = {}
        for name, org, contact, stage, value, days in OPEN_DEALS:
            deal_id = _deal(
                conn,
                contact_ids,
                org_ids,
                position,
                name=name,
                org=org,
                contact=contact,
                stage=stage,
                value=value,
                close_date=today + timedelta(days=days),
            )
            deal_ids[name] = deal_id
            index = rules.OPEN_STAGES.index(stage)
            if index:
                path = list(rules.OPEN_STAGES[index - 1 : index + 1])
                _insert_stage_changes(
                    conn, deal_id, path, _at(today - timedelta(days=3 + index * 4), 11)
                )

        for name, org, contact, value, months, day in WON_DEALS:
            closed = _months_ago(today, months, day)
            deal_id = _deal(
                conn,
                contact_ids,
                org_ids,
                position,
                name=name,
                org=org,
                contact=contact,
                stage="won",
                value=value,
                close_date=closed,
            )
            deal_ids[name] = deal_id
            _insert_stage_changes(
                conn, deal_id, ["proposal", "negotiation", "won"], _at(closed, 14, 2)
            )

        for name, org, contact, value, reached, days in LOST_DEALS:
            closed = today - timedelta(days=days)
            deal_id = _deal(
                conn,
                contact_ids,
                org_ids,
                position,
                name=name,
                org=org,
                contact=contact,
                stage="lost",
                value=value,
                close_date=closed,
            )
            deal_ids[name] = deal_id
            _insert_stage_changes(conn, deal_id, [reached, "lost"], _at(closed, 16, 30))

        deal_contact = dict(DEAL_MAIN_CONTACT)
        for (
            kind,
            contact,
            deal_name,
            text,
            days_ago,
            hour,
            follow_up,
            done,
        ) in ACTIVITIES:
            deal_id = deal_ids[deal_name] if deal_name else None
            # Activities on a deal are on its main contact too (R26).
            contact_index = (
                deal_contact.get(deal_name, contact) if deal_name else contact
            )
            conn.execute(
                insert(db.activities).values(
                    type=kind,
                    contact_id=contact_ids[contact_index]
                    if contact_index is not None
                    else None,
                    deal_id=deal_id,
                    description=text,
                    occurred_at=_at(
                        today - timedelta(days=days_ago), hour, (days_ago * 7) % 60
                    ),
                    follow_up_date=today + timedelta(days=follow_up)
                    if follow_up is not None
                    else None,
                    done=done,
                )
            )


# Each deal's main contact (contact index), by deal name.
DEAL_MAIN_CONTACT = (
    [(d[0], d[2]) for d in OPEN_DEALS]
    + [(d[0], d[2]) for d in WON_DEALS]
    + [(d[0], d[2]) for d in LOST_DEALS]
)


def reset(engine: Engine, today: date) -> None:
    """Wipe every table and fill them with the sample data."""
    db.drop_tables(engine)
    migrate.prepare_database(engine)
    seed(engine, today)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Fill the local Accountable database with sample data."
    )
    parser.add_argument("--reset", action="store_true", help="wipe the database first")
    args = parser.parse_args()
    settings = config.load()
    if not settings.is_local:
        # Never wipe the shared data on Supabase (R5).
        raise SystemExit(
            "npm run seed only resets the local SQLite database. "
            "Set ACCOUNTABLE_SIGN_IN=local."
        )
    where = settings.database_url.removeprefix("sqlite:///")
    engine = db.make_engine(settings.database_url)
    if args.reset:
        reset(engine, date.today())
        print(f"Reset {where} to the sample data.")
    elif migrate.prepare_database(engine):
        seed(engine, date.today())
        print(f"Filled {where} with the sample data.")
    else:
        print(f"{where} already has data. Use --reset to replace it.")
    auth.save_local_people(engine)


if __name__ == "__main__":
    main()
