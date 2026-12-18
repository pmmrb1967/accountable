"""The OpenRouter client: OpenAI's chat format with tools, over plain HTTP (R95)."""

from dataclasses import dataclass, field
from typing import Any, Literal, Self

import httpx

ErrorKind = Literal[
    "no_key", "rate_limited", "bad_key", "no_credit", "too_many_steps", "failed"
]
CALL_SECONDS = 30.0  # concern 30
STATUS_KINDS: dict[int, ErrorKind] = {
    401: "bad_key",
    402: "no_credit",
    429: "rate_limited",
}


class CopilotError(Exception):
    """The Copilot can't answer; `kind` picks the panel's message (R96)."""

    def __init__(self, kind: ErrorKind):
        super().__init__(kind)
        self.kind: ErrorKind = kind


@dataclass(frozen=True)
class Reply:
    """One reply from the model: a text answer, or tools to call."""

    message: dict[str, Any]
    text: str | None = None
    tool_calls: list[dict[str, Any]] = field(default_factory=list)


class OpenRouter:
    """One client per question, opened with `async with`. `transport` lets the tests
    put a stand-in in place of OpenRouter."""

    def __init__(
        self,
        api_key: str,
        model: str,
        base_url: str,
        transport: httpx.AsyncBaseTransport | None = None,
        timeout: float = CALL_SECONDS,
    ):
        self.model = model
        self._client = httpx.AsyncClient(
            base_url=base_url,
            headers={"Authorization": f"Bearer {api_key}"},
            transport=transport,
            timeout=timeout,
        )

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *_exc: object) -> None:
        await self._client.aclose()

    async def complete(
        self, messages: list[dict[str, Any]], tools: list[dict[str, Any]]
    ) -> Reply:
        body = {"model": self.model, "messages": messages, "tools": tools}
        try:
            response = await self._client.post("/chat/completions", json=body)
            data = response.json()
        except (httpx.HTTPError, ValueError):
            raise CopilotError("failed") from None
        if response.status_code != 200:
            raise CopilotError(STATUS_KINDS.get(response.status_code, "failed"))
        return _reply(data)


def _reply(data: Any) -> Reply:
    error = data.get("error") if isinstance(data, dict) else None
    if error:
        # OpenRouter can report an error inside a 200, once a reply has begun.
        code = error.get("code") if isinstance(error, dict) else None
        raise CopilotError(STATUS_KINDS.get(code, "failed"))
    try:
        message = data["choices"][0]["message"]
    except (KeyError, IndexError, TypeError):
        raise CopilotError("failed") from None
    text = (message.get("content") or "").strip() or None
    tool_calls = message.get("tool_calls") or []
    if not text and not tool_calls:
        raise CopilotError("failed")  # a model that gives nothing can't be used
    kept = {"role": "assistant", "content": message.get("content")}
    if tool_calls:
        kept["tool_calls"] = tool_calls
    return Reply(message=kept, text=text, tool_calls=tool_calls)
