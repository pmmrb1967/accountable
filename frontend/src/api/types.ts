// Shapes returned by the backend's JSON API (see docs/spec.md, API).

/** Who added and last changed a record (spec R69, R80, R81). The sample data's
 * author is "Sample data"; `updated_by_name` is null until the first change. */
export interface Authored {
  created_at: string;
  updated_at: string;
  created_by_name: string;
  updated_by_name: string | null;
}

export type Stage =
  "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type ContactStatus = "lead" | "qualified" | "customer";
export type UserActivityType = "note" | "call" | "email";
export type ActivityType = UserActivityType | "stage_change";

export interface Organization extends Authored {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
}

export interface OrganizationRow extends Organization {
  contact_count: number;
  open_deal_count: number;
  open_value: number;
}

export interface Contact extends Authored {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: ContactStatus;
}

export interface Deal extends Authored {
  id: number;
  name: string;
  value: number;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  probability: number;
  close_date: string | null;
  position: number;
  is_late: boolean;
  expected_revenue: number;
}

export interface Activity extends Authored {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  organization_name: string | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  from_stage: Stage | null;
  to_stage: Stage | null;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
  timeline: Activity[];
}

export interface ContactDetail extends Contact {
  deals: Deal[];
  timeline: Activity[];
}

export interface DealDetail extends Deal {
  timeline: Activity[];
}

export interface StageTotal {
  stage: Stage;
  count: number;
  value: number;
  expected_revenue: number;
}

export interface Dashboard {
  today: string;
  tiles: {
    open_value: number;
    open_count: number;
    expected_revenue: number;
    won_this_month_value: number;
    won_this_month_count: number;
    overdue_follow_ups: number;
    due_today_follow_ups: number;
    late_deals: number;
  };
  stages: StageTotal[];
  months: {
    month: string;
    label: string;
    won_count: number;
    won_value: number;
  }[];
  funnel: { stage: Stage; value: number; count: number }[];
  follow_ups: { overdue: Activity[]; today: Activity[]; soon: Activity[] };
  recent: Activity[];
}

export type OrganizationImpact = { contacts: number; deals: number };
export type ContactImpact = {
  activities: number;
  activities_on_deals: number;
  deals: number;
};
export type DealImpact = { activities: number };

export type OrganizationInput = Pick<
  Organization,
  "name" | "website" | "industry" | "notes"
>;
export type ContactInput = Pick<
  Contact,
  "name" | "email" | "phone" | "job_title" | "organization_id" | "status"
>;
export type DealInput = {
  name: string;
  value: number;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  probability?: number | null;
  close_date?: string | null;
};
export type ActivityInput = {
  type: UserActivityType;
  contact_id?: number | null;
  deal_id?: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done?: boolean;
};

/** The signed-in person (GET /api/me). */
export interface Me {
  id: string;
  email: string;
  name: string | null;
  display_name: string;
}

/** The top bar's search (spec R71–R74). */
export interface SearchResults {
  organizations: { id: number; name: string; industry: string | null }[];
  contacts: { id: number; name: string; organization_name: string | null }[];
  deals: {
    id: number;
    name: string;
    organization_name: string | null;
    stage: Stage;
  }[];
}

// The Copilot (spec copilot.md, API)

export interface CopilotStatus {
  ready: boolean;
  model: string;
}

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

/** One message of the conversation the browser keeps and sends (concern 28). */
export interface CopilotMessage {
  role: "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

/** A change the Copilot proposes: a request the person confirms or cancels (R91). */
export interface Proposal {
  id: string;
  method: string;
  path: string;
  body: Record<string, unknown>;
}

export type CopilotErrorKind =
  | "no_key"
  | "rate_limited"
  | "bad_key"
  | "no_credit"
  | "too_many_steps"
  | "failed"
  | "session";

export type CopilotEvent =
  | { type: "lookup"; label: string }
  | ({ type: "proposal" } & Proposal)
  | { type: "answer"; text: string }
  | { type: "done"; messages: CopilotMessage[] }
  | { type: "error"; kind: CopilotErrorKind };
