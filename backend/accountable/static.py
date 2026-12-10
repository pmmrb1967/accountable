"""Serves the built frontend from the API's own address (R76)."""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

from accountable import config


def mount_frontend(app: FastAPI, dist: Path = config.FRONTEND_DIST) -> None:
    """Every path outside /api: the file at that path in `dist`, or index.html so the
    frontend's own routes work on a refresh. Unknown /api paths stay 404 JSON.

    Call it after every API router, since it matches whatever they don't.
    """
    root = dist.resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        wanted = (root / path).resolve()
        if path and wanted.is_relative_to(root) and wanted.is_file():
            return FileResponse(wanted)
        index = root / "index.html"
        if not index.is_file():
            raise HTTPException(
                status_code=404, detail="The frontend isn't built: npm run build"
            )
        return FileResponse(index)
