"""The FastAPI application."""

from pathlib import Path

from fastapi import FastAPI

from accountable import config


def create_app(db_path: Path | None = None) -> FastAPI:
    app = FastAPI(title="Accountable")
    app.state.db_path = db_path or config.db_path()

    @app.get("/api/health")
    def health() -> dict:
        return {"status": "ok"}

    return app


app = create_app()
