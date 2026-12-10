"""Database engine and tables (SQLAlchemy Core, on SQLite or Postgres)."""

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
    false,
    func,
    insert,
    or_,
)

from accountable.rules import (
    CONTACT_STATUSES,
    STAGE_CHANGE,
    STAGES,
    USER_ACTIVITY_TYPES,
)

metadata = MetaData()

# Who added and last changed a record (R69). Empty `created_by` means the sample data
# (concern 25); `updated_by` stays empty until the first change.
PEOPLE_COLUMNS = ("created_by", "updated_by")


def _people() -> list[Column]:
    return [
        Column(name, Text, ForeignKey("users.id", ondelete="SET NULL"))
        for name in PEOPLE_COLUMNS
    ]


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


users = Table(
    "users",
    metadata,
    Column("id", Text, primary_key=True),
    Column("email", Text, nullable=False),
    Column("name", Text),
    *_timestamps(),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    *_timestamps(),
    *_people(),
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
    *_people(),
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
    *_people(),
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
    Column("done", Boolean, nullable=False, server_default=false()),
    Column("from_stage", Text),
    Column("to_stage", Text),
    *_timestamps(),
    *_people(),
    CheckConstraint(
        _activity_type.in_(USER_ACTIVITY_TYPES + (STAGE_CHANGE,)), name="activity_type"
    ),
    CheckConstraint(
        or_(_activity_contact.isnot(None), _activity_deal.isnot(None)),
        name="activity_link",
    ),
)


def make_engine(url: str) -> Engine:
    """An engine for `sqlite:///path` or a Postgres URL."""
    if not url.startswith("sqlite"):
        # Supabase's free plan allows few connections (spec concern 24).
        return create_engine(url, pool_size=5, max_overflow=0, pool_pre_ping=True)

    Path(url.removeprefix("sqlite:///")).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(url)

    @event.listens_for(engine, "connect")
    def _prepare_connection(dbapi_connection, _record):
        # SQLAlchemy's documented recipe: SQLite needs this per connection for ON DELETE rules.
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()
        # SQLite's lower() only knows English letters; Postgres's knows them all.
        # Python's matches Postgres, so search ignores case the same way on both
        # (spec concern 20).
        dbapi_connection.create_function("lower", 1, _lower, deterministic=True)

    return engine


def _lower(value: object) -> object:
    return value.lower() if isinstance(value, str) else value


def create_tables(engine: Engine) -> None:
    """Every table as the code defines it. Apps use the migrations (migrate.py)."""
    metadata.create_all(engine)


def drop_tables(engine: Engine) -> None:
    """Every table, and the migrations' record of what ran."""
    metadata.drop_all(engine)
    Table("alembic_version", MetaData(), Column("version_num", Text)).drop(
        engine, checkfirst=True
    )


def insert_row(conn: Connection, table: Table, **values) -> int:
    """Inserts one row and returns its new id."""
    return conn.execute(
        insert(table).values(**values).returning(table.c.id)
    ).scalar_one()
