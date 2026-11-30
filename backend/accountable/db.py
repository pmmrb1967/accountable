"""Database engine and tables (SQLAlchemy Core, SQLite)."""

from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    Float,
    ForeignKey,
    Integer,
    MetaData,
    Table,
    Text,
    create_engine,
    event,
    func,
    insert,
    inspect,
    or_,
)

from accountable.rules import (
    CONTACT_STATUSES,
    STAGE_CHANGE,
    STAGES,
    USER_ACTIVITY_TYPES,
)

metadata = MetaData()


def _timestamps() -> list[Column]:
    return [
        Column(
            "created_at",
            DateTime,
            nullable=False,
            server_default=func.current_timestamp(),
        ),
        Column(
            "updated_at",
            DateTime,
            nullable=False,
            server_default=func.current_timestamp(),
            onupdate=func.current_timestamp(),
        ),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    Column(
        "organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")
    ),
    _contact_status := Column("status", Text, nullable=False, server_default="lead"),
    *_timestamps(),
    CheckConstraint(_contact_status.in_(CONTACT_STATUSES), name="contact_status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    _deal_value := Column("value", Integer, nullable=False),
    Column(
        "organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")
    ),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    _deal_stage := Column("stage", Text, nullable=False),
    _deal_probability := Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Float, nullable=False),
    *_timestamps(),
    CheckConstraint(_deal_stage.in_(STAGES), name="deal_stage"),
    CheckConstraint(_deal_value >= 0, name="deal_value"),
    CheckConstraint(_deal_probability.between(0, 100), name="deal_probability"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    _activity_type := Column("type", Text, nullable=False),
    _activity_contact := Column(
        "contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")
    ),
    _activity_deal := Column(
        "deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")
    ),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, server_default="0"),
    Column("from_stage", Text),
    Column("to_stage", Text),
    *_timestamps(),
    CheckConstraint(
        _activity_type.in_(USER_ACTIVITY_TYPES + (STAGE_CHANGE,)), name="activity_type"
    ),
    CheckConstraint(
        or_(_activity_contact.isnot(None), _activity_deal.isnot(None)),
        name="activity_link",
    ),
)


def make_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")

    @event.listens_for(engine, "connect")
    def _enable_foreign_keys(dbapi_connection, _record):
        # SQLAlchemy's documented recipe: SQLite needs this per connection for ON DELETE rules.
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def create_tables(engine: Engine) -> None:
    metadata.create_all(engine)


def drop_tables(engine: Engine) -> None:
    metadata.drop_all(engine)


def is_new(engine: Engine) -> bool:
    """True until the tables have been created. Deleting every record doesn't make it new."""
    return not inspect(engine).has_table(organizations.name)


def insert_row(conn: Connection, table: Table, **values) -> int:
    """Inserts one row and returns its new id."""
    return conn.execute(
        insert(table).values(**values).returning(table.c.id)
    ).scalar_one()
