"""The Copilot's routes (spec copilot.md, API). Nothing here writes: lookups go through
the API as the person, and changes go back to the browser as proposals (concern 27)."""

import json
import logging
from collections.abc import AsyncIterator
from datetime import date

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse

from accountable import queries as q
from accountable.config import Settings
from accountable.copilot import conversation
from accountable.copilot.openrouter import CopilotError, OpenRouter
from accountable.copilot.tools import Api, SessionEnded
from accountable.schemas import CopilotIn, CopilotStatus

router = APIRouter(prefix="/api/copilot", tags=["copilot"])
log = logging.getLogger(__name__)


@router.get("", response_model=CopilotStatus)
def status(request: Request):
    settings: Settings = request.app.state.settings
    return {
        "ready": settings.openrouter_api_key is not None,
        "model": settings.openrouter_model,
    }


@router.post("")
async def ask(body: CopilotIn, request: Request, today: date = q.Today):
    settings: Settings = request.app.state.settings
    if settings.openrouter_api_key is None:
        raise HTTPException(status_code=503, detail="no_key")
    messages = [m.model_dump() for m in body.messages]
    events = _events(request, settings, messages, today)
    return StreamingResponse(
        events,
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


async def _events(
    request: Request, settings: Settings, messages: list[dict], today: date
) -> AsyncIterator[str]:
    """One JSON event per line, as they happen. The route holds no database
    connection while it streams, so the lookups' own requests can't lock against it."""
    app = request.app
    limits: conversation.Limits = app.state.copilot_limits
    model = OpenRouter(
        str(settings.openrouter_api_key),
        settings.openrouter_model,
        settings.openrouter_base_url,
        transport=app.state.openrouter_transport,
        timeout=limits.call_seconds,
    )
    api = Api(app, request.headers["authorization"], today)
    try:
        async with model, api:
            async for event in conversation.run(messages, model, api, today, limits):
                yield _line(event)
    except CopilotError as error:
        yield _line({"type": "error", "kind": error.kind})
    except SessionEnded:
        yield _line({"type": "error", "kind": "session"})
    except Exception:
        # The stream has begun, so the browser can only be told it failed.
        log.exception("The Copilot failed")
        yield _line({"type": "error", "kind": "failed"})


def _line(event: dict) -> str:
    return json.dumps(event, default=str) + "\n"
