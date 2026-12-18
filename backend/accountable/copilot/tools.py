"""The Copilot's tools (spec copilot.md, Tools): lookups made as real API requests with
the person's own token (concern 27), and `propose_change`, which only checks a change
against R88's list and hands it back: nothing here can write."""

import json
import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
from typing import Any, Self

import httpx
from fastapi import FastAPI
from pydantic import BaseModel, ValidationError

from accountable import schemas

Arguments = dict[str, Any]


class SessionEnded(Exception):
    """A lookup was refused with 401: the question ends, and so does the session."""


# Lookups


@dataclass(frozen=True)
class Lookup:
    description: str
    path: str  # a template filled from the arguments, such as /api/deals/{id}
    label: Callable[[Arguments], str]  # what the panel shows (R94)
    query: tuple[str, ...] = ()  # arguments sent as query parameters
    needs_id: bool = False


def _id_schema(what: str) -> dict[str, Any]:
    return {
        "type": "object",
        "properties": {"id": {"type": "integer", "description": f"The {what}'s id"}},
        "required": ["id"],
    }


LOOKUPS: dict[str, Lookup] = {
    "search": Lookup(
        "Find organizations, contacts and deals whose name contains some text, "
        "as the top bar's search does (up to 5 of each).",
        "/api/search",
        lambda a: f"Searching for “{a.get('q', '')}”",
        query=("q",),
    ),
    "list_organizations": Lookup(
        "Every organization, with its contacts and open deals counted.",
        "/api/organizations",
        lambda _a: "Looking up organizations",
    ),
    "get_organization": Lookup(
        "One organization, with its contacts, deals and timeline.",
        "/api/organizations/{id}",
        lambda a: f"Reading organization {a['id']}",
        needs_id=True,
    ),
    "list_contacts": Lookup(
        "Every contact, or only those with one status (lead, qualified, customer).",
        "/api/contacts",
        lambda _a: "Looking up contacts",
        query=("status",),
    ),
    "get_contact": Lookup(
        "One contact, with their deals and timeline (activities and follow-ups).",
        "/api/contacts/{id}",
        lambda a: f"Reading contact {a['id']}",
        needs_id=True,
    ),
    "list_deals": Lookup(
        "Every deal, with its stage, value, probability, close date and whether "
        "it's late.",
        "/api/deals",
        lambda _a: "Looking up deals",
    ),
    "get_deal": Lookup(
        "One deal, with its timeline (activities, follow-ups and stage changes).",
        "/api/deals/{id}",
        lambda a: f"Reading deal {a['id']}",
        needs_id=True,
    ),
    "dashboard": Lookup(
        "The dashboard's figures: pipeline by stage, won this month, recent "
        "activity, and follow-ups coming up and overdue.",
        "/api/dashboard",
        lambda _a: "Reading the dashboard",
    ),
}

_LOOKUP_SCHEMAS: dict[str, dict[str, Any]] = {
    "search": {
        "type": "object",
        "properties": {"q": {"type": "string", "description": "Part of a name"}},
        "required": ["q"],
    },
    "get_organization": _id_schema("organization"),
    "list_contacts": {
        "type": "object",
        "properties": {
            "status": {"type": "string", "enum": ["lead", "qualified", "customer"]}
        },
    },
    "get_contact": _id_schema("contact"),
    "get_deal": _id_schema("deal"),
}


class Api:
    """Requests to Accountable's own API, inside this process, as the person whose
    `Authorization` header this carries, so every route's checks apply (R90)."""

    def __init__(self, app: FastAPI, authorization: str, today: date):
        self._client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://accountable",
            headers={"Authorization": authorization},
        )
        self._today = today.isoformat()

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *_exc: object) -> None:
        await self._client.aclose()

    async def lookup(self, name: str, arguments: Arguments) -> Any:
        """The route's answer, or its status and `detail` when it fails, for the
        model to read. Raises SessionEnded on a 401."""
        lookup = LOOKUPS[name]
        params = {"today": self._today}
        params.update({k: arguments[k] for k in lookup.query if arguments.get(k)})
        response = await self._client.get(
            lookup.path.format(**arguments), params=params
        )
        if response.status_code == 401:
            raise SessionEnded
        if response.is_success:
            return response.json()
        return {"status": response.status_code, "detail": _detail(response)}


def _detail(response: httpx.Response) -> Any:
    try:
        return response.json().get("detail")
    except ValueError:
        return response.text


def lookup_problem(name: str, arguments: Arguments) -> str | None:
    """Why these arguments can't make the lookup, or None when they can."""
    if LOOKUPS[name].needs_id and not isinstance(arguments.get("id"), int):
        return "This tool needs an integer id."
    return None


# Changes (R88)


@dataclass(frozen=True)
class Allowed:
    method: str
    pattern: str
    body: type[BaseModel]
    does: str

    def matches(self, method: str, path: str) -> bool:
        return method == self.method and re.fullmatch(self.pattern, path) is not None

    def describe(self) -> str:
        fields = ", ".join(self.body.model_fields)
        path = self.pattern.replace(r"\d+", "{id}")
        return f"{self.method} {path}: {self.does} (body fields: {fields})"


ALLOWED = (
    Allowed(
        "POST", "/api/organizations", schemas.OrganizationIn, "add an organization"
    ),
    Allowed("POST", "/api/contacts", schemas.ContactIn, "add a contact"),
    Allowed("POST", "/api/deals", schemas.DealIn, "add a deal"),
    Allowed(
        "PATCH",
        r"/api/organizations/\d+",
        schemas.OrganizationPatch,
        "edit an organization",
    ),
    Allowed("PATCH", r"/api/contacts/\d+", schemas.ContactPatch, "edit a contact"),
    Allowed(
        "PATCH",
        r"/api/deals/\d+",
        schemas.DealPatch,
        "edit a deal, or move it to another stage with a new stage",
    ),
    Allowed(
        "POST",
        "/api/activities",
        schemas.ActivityIn,
        "log a note, call or email on a contact or a deal, with an optional "
        "follow_up_date",
    ),
    Allowed(
        "PATCH",
        r"/api/activities/\d+",
        schemas.ActivityPatch,
        "edit an activity, or mark its follow-up done with done: true",
    ),
)

WAITING = (
    "Proposed. Nothing has changed yet: the person sees a card for this change and "
    "confirms or cancels it. You'll learn which with their next message. Don't say "
    "it's done."
)


@dataclass(frozen=True)
class Proposal:
    id: str
    method: str
    path: str
    body: Arguments

    def event(self) -> dict[str, Any]:
        return {"type": "proposal", **self.__dict__}


def check_proposal(call_id: str, arguments: Arguments) -> Proposal | str:
    """The proposal, unchanged, when R88 allows it; otherwise why it's refused."""
    method = str(arguments.get("method", "")).upper()
    path = str(arguments.get("path", ""))
    body = arguments.get("body")
    if method == "DELETE":
        return (
            "Refused: the Copilot never deletes anything. The person can delete it "
            "in the app, from the record's page."
        )
    allowed = next((a for a in ALLOWED if a.matches(method, path)), None)
    if allowed is None:
        return f"Refused: {method} {path} isn't a change the Copilot may propose."
    if not isinstance(body, dict) or not body:
        return "Refused: the change needs a body with the fields to set."
    try:
        allowed.body.model_validate(body)
    except ValidationError as error:
        return f"Refused: the API would refuse this body: {_problems(error)}"
    return Proposal(call_id, method, path, body)


def _problems(error: ValidationError) -> str:
    return "; ".join(
        f"{'.'.join(str(p) for p in e['loc']) or 'body'}: {e['msg']}"
        for e in error.errors()
    )


# The tool definitions, in OpenAI's format


def _function(name: str, description: str, parameters: dict) -> dict[str, Any]:
    return {
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": parameters,
        },
    }


def _propose_description() -> str:
    allowed = "\n".join(f"- {a.describe()}" for a in ALLOWED)
    return (
        "Propose one change to the CRM. Nothing is written: the person sees a card "
        "and confirms or cancels it. One call per change. Allowed requests:\n"
        + allowed
        + "\nDates are YYYY-MM-DD, money is a whole number. Never DELETE."
    )


def definitions() -> list[dict[str, Any]]:
    lookups = [
        _function(
            name,
            lookup.description,
            _LOOKUP_SCHEMAS.get(name, {"type": "object", "properties": {}}),
        )
        for name, lookup in LOOKUPS.items()
    ]
    propose = _function(
        "propose_change",
        _propose_description(),
        {
            "type": "object",
            "properties": {
                "method": {"type": "string", "enum": ["POST", "PATCH"]},
                "path": {"type": "string", "description": "Such as /api/deals/12"},
                "body": {"type": "object", "description": "The fields to set"},
            },
            "required": ["method", "path", "body"],
        },
    )
    return [*lookups, propose]


def as_tool_result(value: Any) -> str:
    return value if isinstance(value, str) else json.dumps(value, default=str)
