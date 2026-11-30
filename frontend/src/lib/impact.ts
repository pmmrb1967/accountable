import type {
  ContactImpact,
  DealImpact,
  OrganizationImpact,
} from "../api/types";

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

const activities = (n: number) => plural(n, "activity", "activities");

/** R30: contacts and deals stay, with no organization. */
export function organizationImpactText(i: OrganizationImpact): string[] {
  if (i.contacts === 0 && i.deals === 0)
    return ["No contacts or deals are linked to it."];
  const parts = [
    i.contacts ? plural(i.contacts, "contact") : "",
    i.deals ? plural(i.deals, "deal") : "",
  ].filter(Boolean);
  return [`Its ${parts.join(" and ")} will be kept, with no organization.`];
}

/** R31 and concern 5: their activities go, including ones also on deals; deals stay. */
export function contactImpactText(i: ContactImpact): string[] {
  if (i.activities === 0 && i.deals === 0)
    return ["They have no activities or deals."];
  const lines: string[] = [];
  if (i.activities) {
    const k = i.activities_on_deals;
    const onDeals = k
      ? `, including ${k} shown on ${k === 1 ? "a deal" : "deals"}`
      : "";
    lines.push(`${activities(i.activities)} will be deleted${onDeals}.`);
  }
  if (i.deals)
    lines.push(
      `Their ${plural(i.deals, "deal")} will be kept, with no main contact.`,
    );
  return lines;
}

/** R32: its activities go, stage changes included. */
export function dealImpactText(i: DealImpact): string[] {
  if (i.activities === 0) return ["It has no activities."];
  return [
    `Its ${activities(i.activities)} will be deleted, including stage changes.`,
  ];
}
