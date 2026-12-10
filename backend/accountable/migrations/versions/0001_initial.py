"""The tables as they were before sign-in: organizations, contacts, deals, activities.

A database made before migrations existed has exactly these, and is marked as at this
migration rather than running it (migrate.py).

Revision ID: 0001
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column(
            "created_at",
            sa.DateTime,
            nullable=False,
            server_default=sa.func.current_timestamp(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime,
            nullable=False,
            server_default=sa.func.current_timestamp(),
        ),
    ]


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("website", sa.Text),
        sa.Column("industry", sa.Text),
        sa.Column("notes", sa.Text),
        *_timestamps(),
    )
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("email", sa.Text),
        sa.Column("phone", sa.Text),
        sa.Column("job_title", sa.Text),
        sa.Column(
            "organization_id",
            sa.Integer,
            sa.ForeignKey("organizations.id", ondelete="SET NULL"),
        ),
        sa.Column("status", sa.Text, nullable=False, server_default="lead"),
        *_timestamps(),
        sa.CheckConstraint(
            sa.column("status").in_(("lead", "qualified", "customer")),
            name="contact_status",
        ),
    )
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("value", sa.Integer, nullable=False),
        sa.Column(
            "organization_id",
            sa.Integer,
            sa.ForeignKey("organizations.id", ondelete="SET NULL"),
        ),
        sa.Column(
            "contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")
        ),
        sa.Column("stage", sa.Text, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date),
        sa.Column("position", sa.Float, nullable=False),
        *_timestamps(),
        sa.CheckConstraint(
            sa.column("stage").in_(
                ("new", "qualified", "proposal", "negotiation", "won", "lost")
            ),
            name="deal_stage",
        ),
        sa.CheckConstraint(sa.column("value") >= 0, name="deal_value"),
        sa.CheckConstraint(
            sa.column("probability").between(0, 100), name="deal_probability"
        ),
    )
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("type", sa.Text, nullable=False),
        sa.Column(
            "contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="CASCADE")
        ),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="CASCADE")),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("occurred_at", sa.DateTime, nullable=False),
        sa.Column("follow_up_date", sa.Date),
        sa.Column("done", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("from_stage", sa.Text),
        sa.Column("to_stage", sa.Text),
        *_timestamps(),
        sa.CheckConstraint(
            sa.column("type").in_(("note", "call", "email", "stage_change")),
            name="activity_type",
        ),
        sa.CheckConstraint(
            sa.or_(
                sa.column("contact_id").isnot(None), sa.column("deal_id").isnot(None)
            ),
            name="activity_link",
        ),
    )


def downgrade() -> None:
    for table in ("activities", "deals", "contacts", "organizations"):
        op.drop_table(table)
