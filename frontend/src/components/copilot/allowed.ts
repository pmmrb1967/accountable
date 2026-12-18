// The changes the Copilot may propose (R88), the same list as the backend's
// copilot/tools.py, and the words a card uses for each. The words come from the
// request and the record's current values, never from the model (concern 29).
import type {
  Activity,
  Contact,
  ContactStatus,
  Deal,
  OrganizationRow,
  Proposal,
  Stage,
} from "../../api/types";
import { formatDate, formatWhen, todayISO } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { stageLabel, statusInfo } from "../../lib/stages";

export type RecordKind = "organization" | "contact" | "deal" | "activity";

interface AllowedRequest {
  method: "POST" | "PATCH";
  kind: RecordKind;
  pattern: RegExp;
}

const ID = String.raw`(\d+)`;
const pathOf = (plural: string, withId: boolean) =>
  new RegExp(`^/api/${plural}${withId ? `/${ID}` : ""}$`);

const PLURAL: Record<RecordKind, string> = {
  organization: "organizations",
  contact: "contacts",
  deal: "deals",
  activity: "activities",
};

export const ALLOWED: AllowedRequest[] = (
  ["organization", "contact", "deal", "activity"] as const
).flatMap((kind) => [
  { method: "POST", kind, pattern: pathOf(PLURAL[kind], false) },
  { method: "PATCH", kind, pattern: pathOf(PLURAL[kind], true) },
]);

export interface Matched {
  method: "POST" | "PATCH";
  kind: RecordKind;
  /** The record a PATCH changes. */
  id: number | null;
}

/** The allowed request this proposal is, or null: a card never sends anything else. */
export function matchProposal(proposal: Proposal): Matched | null {
  for (const rule of ALLOWED) {
    const found =
      proposal.method === rule.method && rule.pattern.exec(proposal.path);
    if (found)
      return {
        method: rule.method,
        kind: rule.kind,
        id: found[1] ? Number(found[1]) : null,
      };
  }
  return null;
}

/** The path for `api()`, which adds /api itself. */
export const apiPath = (proposal: Proposal) =>
  proposal.path.replace(/^\/api/, "");

/** A value as the card shows it: text, or a stage or status tag. */
export interface Shown {
  text: string;
  stage?: Stage;
  status?: ContactStatus;
}

export interface Line {
  label: string;
  /** The current value, for a change to a record that exists. */
  from: Shown | null;
  to: Shown;
}

export interface Description {
  title: string;
  lines: Line[];
}

/** The records a card reads its names and current values from. */
export interface Records {
  organizations: OrganizationRow[];
  contacts: Contact[];
  deals: Deal[];
  activity?: Activity;
}

const LABELS: Record<string, string> = {
  name: "Name",
  website: "Website",
  industry: "Industry",
  notes: "Notes",
  email: "Email",
  phone: "Phone",
  job_title: "Job title",
  organization_id: "Organization",
  status: "Status",
  value: "Value",
  stage: "Stage",
  probability: "Probability",
  close_date: "Close date",
  contact_id: "Main contact",
  type: "Type",
  description: "What happened",
  occurred_at: "When",
  follow_up_date: "Follow-up date",
  done: "Done",
  deal_id: "Deal",
};

const labelOf = (kind: RecordKind, field: string) =>
  kind === "activity" && field === "contact_id"
    ? "Contact"
    : (LABELS[field] ?? field);

const TYPES: Record<string, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
};

const nameIn = (list: { id: number; name: string }[], id: unknown) =>
  list.find((r) => r.id === id)?.name ?? `#${String(id)}`;

const NOTHING: Shown = { text: "—" };

type Shower = (value: unknown, records: Records) => Shown;

const SHOWERS: Record<string, Shower> = {
  value: (v) => ({ text: formatMoney(Number(v)) }),
  probability: (v) => ({ text: `${String(v)}%` }),
  stage: (v) => ({ text: stageLabel(v as Stage), stage: v as Stage }),
  status: (v) => ({
    text: statusInfo(v as ContactStatus).label,
    status: v as ContactStatus,
  }),
  close_date: (v) => ({ text: formatDate(String(v)) }),
  follow_up_date: (v) => ({ text: formatDate(String(v)) }),
  occurred_at: (v) => ({ text: formatWhen(String(v), todayISO()) }),
  done: (v) => ({ text: v ? "Yes" : "No" }),
  type: (v) => ({ text: TYPES[String(v)] ?? String(v) }),
  organization_id: (v, r) => ({ text: nameIn(r.organizations, v) }),
  contact_id: (v, r) => ({ text: nameIn(r.contacts, v) }),
  deal_id: (v, r) => ({ text: nameIn(r.deals, v) }),
};

/** A field's value in the app's formats: money with its currency, dates as
 * "12 Jan 2027", names for linked records. */
function show(field: string, value: unknown, records: Records): Shown {
  if (value === null || value === undefined || value === "") return NOTHING;
  const shower = SHOWERS[field];
  return shower ? shower(value, records) : { text: String(value) };
}

/** The record a PATCH changes, or undefined when it can't be found. */
export function currentRecord(
  matched: Matched,
  records: Records,
): Record<string, unknown> | undefined {
  if (matched.kind === "activity") return records.activity as never;
  const list = {
    organization: records.organizations,
    contact: records.contacts,
    deal: records.deals,
  }[matched.kind];
  return list.find((r) => r.id === matched.id) as never;
}

function activityTarget(activity: Record<string, unknown>, records: Records) {
  if (activity.contact_id != null)
    return String(
      activity.contact_name ?? nameIn(records.contacts, activity.contact_id),
    );
  return String(activity.deal_name ?? nameIn(records.deals, activity.deal_id));
}

const article = (word: string) => (/^[aeiou]/i.test(word) ? "an" : "a");

function title(
  matched: Matched,
  body: Record<string, unknown>,
  current: Record<string, unknown> | undefined,
  records: Records,
): string {
  const fields = Object.keys(body);
  if (matched.kind === "activity") {
    const target = activityTarget(current ?? body, records);
    if (matched.method === "POST") {
      const type = String(body.type ?? "note");
      return `Log ${article(type)} ${type} on ${target}`;
    }
    if (fields.length === 1 && body.done === true)
      return `Mark follow-up done on ${target}`;
    return `Edit ${String(current?.type ?? "activity")} on ${target}`;
  }
  if (matched.method === "POST") return `Add ${matched.kind}`;
  const name = String(current?.name ?? "");
  const verb =
    matched.kind === "deal" && fields.length === 1 && "stage" in body
      ? "Move"
      : "Edit";
  return `${verb} ${matched.kind} ${name}`;
}

/** The card's title and one line per field, from the request and, for a change to
 * a record that exists, its current values. */
export function describe(
  proposal: Proposal,
  matched: Matched,
  records: Records,
): Description {
  const current =
    matched.method === "PATCH" ? currentRecord(matched, records) : undefined;
  const lines = Object.entries(proposal.body).map(([field, value]) => ({
    label: labelOf(matched.kind, field),
    from: current ? show(field, current[field], records) : null,
    to: show(field, value, records),
  }));
  return { title: title(matched, proposal.body, current, records), lines };
}

/** Where a saved record's page is, from the API's answer. */
export function recordLink(kind: RecordKind, saved: unknown): string | null {
  const record = (saved ?? {}) as Record<string, unknown>;
  if (kind !== "activity")
    return record.id != null ? `/${PLURAL[kind]}/${String(record.id)}` : null;
  if (record.contact_id != null)
    return `/contacts/${String(record.contact_id)}`;
  if (record.deal_id != null) return `/deals/${String(record.deal_id)}`;
  return null;
}
