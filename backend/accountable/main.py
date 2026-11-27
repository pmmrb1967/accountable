"""The FastAPI application."""

from pathlib import Path

from fastapi import FastAPI

from accountable import config, db
from accountable.routers import activities, contacts, dashboard, deals, organizations


def create_app(db_path: Path | None = None, seed_if_empty: bool = True) -> FastAPI:
    app = FastAPI(title="Accountable")
    engine = db.make_engine(db_path or config.db_path())
    db.create_tables(engine)
    app.state.engine = engine

    @app.get("/api/health")
    def health() -> dict:
        return {"status": "ok"}

    for module in (organizations, contacts, deals, activities, dashboard):
        app.include_router(module.router)
    return app

