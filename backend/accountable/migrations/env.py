"""Alembic's entry point. Run from the code (migrate.py), never from a command line."""

from alembic import context

from accountable.db import metadata

config = context.config

if context.is_offline_mode():
    # Renders the SQL without a database, for tests (test_migrations.py).
    context.configure(
        url=config.get_main_option("sqlalchemy.url"),
        target_metadata=metadata,
        literal_binds=True,
    )
else:
    context.configure(
        connection=config.attributes["connection"], target_metadata=metadata
    )

with context.begin_transaction():
    context.run_migrations()
