"""People: the users table, who added and last changed each record, and, on Postgres,
row-level security so Supabase's Data API can't reach any table (spec concern 19, R79).

Revision ID: 0002
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

RECORD_TABLES = ("organizations", "contacts", "deals", "activities")
ALL_TABLES = (*RECORD_TABLES, "users", "alembic_version")


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Text, primary_key=True),
        sa.Column("email", sa.Text, nullable=False),
        sa.Column("name", sa.Text),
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
    )
    for table in RECORD_TABLES:
        for column in ("created_by", "updated_by"):
            # Inline REFERENCES: SQLite can add it to an existing table without
            # copying the table, which would empty the links pointing at it.
            op.add_column(
                table,
                sa.Column(
                    column, sa.Text, sa.ForeignKey("users.id", ondelete="SET NULL")
                ),
                inline_references=True,
            )
    if op.get_context().dialect.name == "postgresql":
        for table in ALL_TABLES:
            # SQLAlchemy Core has no expression for this: the one raw SQL statement
            # in the code. No policies follow, so the Data API sees nothing.
            op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    for table in RECORD_TABLES:
        for column in ("updated_by", "created_by"):
            op.drop_column(table, column)
    op.drop_table("users")
