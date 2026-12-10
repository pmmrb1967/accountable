"""The FastAPI application."""

from datetime import date

from fastapi import Depends, FastAPI

from accountable import auth, config, db, migrate, seed, static
from accountable.routers import (
    activities,
    contacts,
    dashboard,
    deals,
    organizations,
    search,
    session,
)

SIGNED_IN = (
    organizations,
    contacts,
    deals,
    activities,
    dashboard,
    search,
    session,
)


def create_app(
    settings: config.Settings | None = None,
    seed_if_empty: bool = True,
    tokens: auth.Tokens | None = None,
) -> FastAPI:
    """The app for `settings` (from the environment when not given). `tokens` replaces
    the token check, for tests of Supabase mode that never reach Supabase."""
    settings = settings or config.load()
    app = FastAPI(title="Accountable")
    engine = db.make_engine(settings.database_url)
    if migrate.prepare_database(engine) and seed_if_empty:
        # A brand-new database starts with the sample data (R5, R77).
        seed.seed(engine, date.today())
    app.state.engine = engine
    app.state.settings = settings
    app.state.tokens = tokens or (
        auth.LocalTokens()
        if settings.is_local
        else auth.SupabaseTokens(str(settings.supabase_url))
    )
    app.state.people_seen = {}

    @app.get("/api/health")
    def health() -> dict:
        return {"status": "ok"}

    app.include_router(session.open_router)
    # Every other route refuses a request without a valid token (R65).
    for module in SIGNED_IN:
        app.include_router(module.router, dependencies=[Depends(auth.current_person)])
    if not settings.is_local:
        # Last, since it answers every path the API doesn't (R76).
        static.mount_frontend(app)
    return app
