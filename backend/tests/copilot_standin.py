"""A stand-in for OpenRouter: plays back scripted model replies, in this process, and
records every request it gets. No test reaches the real OpenRouter (R83)."""

import asyncio
import json
from dataclasses import dataclass
from typing import Any

import httpx


def answer(text: str) -> dict[str, Any]:
    """A reply holding a plain answer."""
    return {"role": "assistant", "content": text}


def calls(*tool_calls: tuple[str, dict[str, Any]]) -> dict[str, Any]:
    """A reply asking for tools, as (name, arguments) pairs."""
    return {
        "role": "assistant",
        "content": None,
        "tool_calls": [
            {
                "id": f"call_{i}_{name}",
                "type": "function",
                "function": {"name": name, "arguments": json.dumps(arguments)},
            }
            for i, (name, arguments) in enumerate(tool_calls)
        ],
    }


def propose(method: str, path: str, body: dict | None = None) -> tuple[str, dict]:
    request: dict[str, Any] = {"method": method, "path": path}
    if body is not None:
        request["body"] = body
    return ("propose_change", request)


@dataclass
class Status:
    """A reply that is an HTTP error from OpenRouter."""

    code: int


class Timeout:
    """A reply that never comes: raises the timeout at once, rather than waiting."""


@dataclass
class Slow:
    """A reply that comes after `seconds` (kept to milliseconds in the tests)."""

    seconds: float
    reply: Any


@dataclass
class Seen:
    url: str
    headers: httpx.Headers
    body: dict[str, Any]

    @property
    def messages(self) -> list[dict[str, Any]]:
        return self.body["messages"]


class StandIn:
    def __init__(self, *replies: Any):
        self.replies = list(replies)
        self.requests: list[Seen] = []
        self.transport = httpx.MockTransport(self._handle)

    def script(self, *replies: Any) -> None:
        self.replies = list(replies)

    async def _handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(
            Seen(str(request.url), request.headers, json.loads(request.content))
        )
        reply = self.replies.pop(0) if self.replies else answer("Nothing scripted.")
        if isinstance(reply, Slow):
            await asyncio.sleep(reply.seconds)
            reply = reply.reply
        if isinstance(reply, Timeout):
            raise httpx.ReadTimeout("scripted timeout", request=request)
        if isinstance(reply, Status):
            return httpx.Response(reply.code, json={"error": {"code": reply.code}})
        return httpx.Response(200, json={"choices": [{"message": reply}]})
