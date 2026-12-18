"""Request and response models."""

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]
Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=5000)]
Description = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)
]
Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
UserActivityType = Literal["note", "call", "email"]
ActivityType = Literal["note", "call", "email", "stage_change"]
Probability = Annotated[int, Field(ge=0, le=100)]
Money = Annotated[int, Field(ge=0)]


class Strict(BaseModel):
    # An unknown field is an error, so no request can name who made a change (R65).
    model_config = ConfigDict(extra="forbid")


class Authored(BaseModel):
    """Who added and last changed a record (R69, R80, R81)."""

    created_at: datetime
    updated_at: datetime
    created_by_name: str
    updated_by_name: str | None


# Organizations


class OrganizationIn(Strict):
    name: Name
    website: Text | None = None
    industry: Text | None = None
    notes: Text | None = None


class OrganizationPatch(Strict):
    name: Name | None = None
    website: Text | None = None
    industry: Text | None = None
    notes: Text | None = None


class OrganizationOut(Authored):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None


class OrganizationRow(OrganizationOut):
    contact_count: int
    open_deal_count: int
    open_value: int


# Contacts


class ContactIn(Strict):
    name: Name
    email: Text | None = None
    phone: Text | None = None
    job_title: Text | None = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactPatch(Strict):
    name: Name | None = None
    email: Text | None = None
    phone: Text | None = None
    job_title: Text | None = None
    organization_id: int | None = None
    status: Status | None = None


class ContactOut(Authored):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status


# Deals


class DealIn(Strict):
    name: Name
    value: Money
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage = "new"
    probability: Probability | None = None
    close_date: date | None = None


class DealPatch(Strict):
    name: Name | None = None
    value: Money | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage | None = None
    probability: Probability | None = None
    close_date: date | None = None


class DealMove(Strict):
    stage: Stage
    before_id: int | None = None
    after_id: int | None = None


class DealOut(Authored):
    id: int
    name: str
    value: int
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    probability: int
    close_date: date | None
    position: float
    is_late: bool
    expected_revenue: int


# Activities


class ActivityIn(Strict):
    type: UserActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: Description
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False


class ActivityPatch(Strict):
    type: UserActivityType | None = None
    description: Description | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None


class ActivityOut(Authored):
    id: int
    type: ActivityType
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    organization_name: str | None
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    from_stage: Stage | None
    to_stage: Stage | None


# Record pages


class OrganizationDetail(OrganizationOut):
    contacts: list[ContactOut]
    deals: list[DealOut]
    timeline: list[ActivityOut]


class ContactDetail(ContactOut):
    deals: list[DealOut]
    timeline: list[ActivityOut]


class DealDetail(DealOut):
    timeline: list[ActivityOut]


# Search (R71–R74)


class OrganizationHit(BaseModel):
    id: int
    name: str
    industry: str | None


class ContactHit(BaseModel):
    id: int
    name: str
    organization_name: str | None


class DealHit(BaseModel):
    id: int
    name: str
    organization_name: str | None
    stage: Stage


class SearchOut(BaseModel):
    organizations: list[OrganizationHit]
    contacts: list[ContactHit]
    deals: list[DealHit]


# Session


class LocalSignIn(Strict):
    email: str
    password: str


class TokenOut(BaseModel):
    token: str


class MeOut(BaseModel):
    id: str
    email: str
    name: str | None
    display_name: str


# The Copilot (copilot.md)


class CopilotMessage(BaseModel):
    """One message of the conversation the browser keeps (concern 28). Only these
    roles: the instructions are the backend's alone, never the browser's."""

    model_config = ConfigDict(extra="allow")
    role: Literal["user", "assistant", "tool"]


class CopilotIn(Strict):
    messages: list[CopilotMessage] = Field(min_length=1)


class CopilotStatus(BaseModel):
    ready: bool
    model: str
