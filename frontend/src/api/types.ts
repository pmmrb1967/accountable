// Shapes returned by the backend's JSON API (see docs/spec.md, API).

export type Stage =
  "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type ContactStatus = "lead" | "qualified" | "customer";
export type UserActivityType = "note" | "call" | "email";
export type ActivityType = UserActivityType | "stage_change";

export interface Organization {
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

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: ContactStatus;
}

export interface Deal {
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

export interface Activity {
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
