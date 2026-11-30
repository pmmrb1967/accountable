import { describe, expect, it } from "vitest";
import {
  contactImpactText,
  dealImpactText,
  organizationImpactText,
} from "./impact";

describe("organizationImpactText (R30)", () => {
  it("says contacts and deals are kept without the organization", () => {
    expect(organizationImpactText({ contacts: 3, deals: 1 })).toEqual([
      "Its 3 contacts and 1 deal will be kept, with no organization.",
    ]);
  });
  it("says when nothing is linked", () => {
    expect(organizationImpactText({ contacts: 0, deals: 0 })).toEqual([
      "No contacts or deals are linked to it.",
    ]);
  });
});

describe("contactImpactText (R31, concern 5)", () => {
  it("counts activities, those also on deals, and kept deals", () => {
    expect(
      contactImpactText({ activities: 3, activities_on_deals: 2, deals: 1 }),
    ).toEqual([
      "3 activities will be deleted, including 2 shown on deals.",
      "Their 1 deal will be kept, with no main contact.",
    ]);
  });
  it("says when the one activity is shown on a deal", () => {
    expect(
      contactImpactText({ activities: 1, activities_on_deals: 1, deals: 0 }),
    ).toEqual(["1 activity will be deleted, including 1 shown on a deal."]);
  });
  it("handles none", () => {
    expect(
      contactImpactText({ activities: 0, activities_on_deals: 0, deals: 0 }),
    ).toEqual(["They have no activities or deals."]);
  });
  it("leaves out the deal part when none are on deals", () => {
    expect(
      contactImpactText({ activities: 1, activities_on_deals: 0, deals: 0 }),
    ).toEqual(["1 activity will be deleted."]);
  });
});

describe("dealImpactText (R32)", () => {
  it("counts activities", () => {
    expect(dealImpactText({ activities: 4 })).toEqual([
      "Its 4 activities will be deleted, including stage changes.",
    ]);
    expect(dealImpactText({ activities: 0 })).toEqual([
      "It has no activities.",
    ]);
  });
});
