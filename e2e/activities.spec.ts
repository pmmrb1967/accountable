import type { Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";
import { openSection } from "./helpers";

test.beforeAll(resetData);

async function openDeal(page: Page, name: string) {
  await openSection(page, "Deals");
  await page.getByRole("searchbox", { name: "Search deals" }).fill(name);
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

const timeline = (page: Page) =>
  page.getByRole("region", { name: "Timeline" }).getByRole("listitem");

test("record pages show their linked records", async ({ page }) => {
  await openSection(page, "Organizations");
  await page.getByRole("link", { name: "Atlas Freight" }).click();
  for (const name of [
    "Ella Johansson",
    "Marcus Bell",
    "Jonas Weber",
    "Contract renewal",
    "Warehouse sensors",
    "Freight audit",
  ]) {
    await expect(
      page.getByRole("link", { name, exact: true }).first(),
    ).toBeVisible();
  }
  // The combined timeline has activities from its deals and its contacts, newest first.
  await expect(
    timeline(page).filter({ hasText: "Renewal looks safe" }),
  ).toBeVisible();
  await expect(
    timeline(page).filter({ hasText: "Install went well" }),
  ).toBeVisible();

  await page
    .getByRole("region", { name: "Contacts" })
    .getByRole("link", { name: "Ella Johansson" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Ella Johansson" }),
  ).toBeVisible();
  await page
    .getByRole("region", { name: "Details" })
    .getByRole("link", { name: "Atlas Freight" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Atlas Freight" }),
  ).toBeVisible();
});

test("an activity logged on a deal shows on the deal and its main contact (R26)", async ({
  page,
}) => {
  await openDeal(page, "Contract renewal");
  await page.getByRole("button", { name: "Log activity" }).click();
  const panel = page.getByRole("dialog", { name: "Log activity" });
  await panel.getByRole("button", { name: "Call" }).click();
  await panel
    .getByLabel("What happened")
    .fill("Talked through the two-year term");
  await panel.getByLabel("Follow-up date").fill("2030-01-15");
  await panel.getByRole("button", { name: "Log activity" }).click();
  await expect(panel).toBeHidden();

  // Newest first on the deal.
  await expect(timeline(page).first()).toContainText(
    "Talked through the two-year term",
  );
  await expect(timeline(page).first()).toContainText("Follow up 15 Jan 2030");

  // And on the main contact.
  await page
    .getByRole("region", { name: "Details" })
    .getByRole("link", { name: "Ella Johansson" })
    .click();
  await expect(timeline(page).first()).toContainText(
    "Talked through the two-year term",
  );

  // Edit it there.
  await timeline(page).first().hover();
  await timeline(page)
    .first()
    .getByRole("button", { name: "Edit activity" })
    .click();
  const edit = page.getByRole("dialog", { name: "Edit activity" });
  await edit
    .getByLabel("What happened")
    .fill("Talked through the three-year term");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(timeline(page).first()).toContainText("three-year term");

  // Mark the follow-up done.
  await timeline(page)
    .first()
    .getByRole("button", { name: "Mark done" })
    .click();
  await expect(
    timeline(page).first().getByRole("button", { name: "Mark done" }),
  ).toHaveCount(0);

  // Delete it; it leaves the deal's timeline too.
  await timeline(page).first().hover();
  await timeline(page)
    .first()
    .getByRole("button", { name: "Delete activity" })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("three-year term")).toHaveCount(0);
  await openDeal(page, "Contract renewal");
  await expect(page.getByText("three-year term")).toHaveCount(0);
});

test("changing a deal's stage logs it in the timeline (R29)", async ({
  page,
}) => {
  await openDeal(page, "Data platform");
  await page
    .getByRole("group", { name: "Change stage" })
    .getByRole("button", { name: "Negotiation" })
    .click();
  await expect(timeline(page).first()).toContainText(
    "Moved from Proposal to Negotiation",
  );
  await expect(page.getByRole("region", { name: "Details" })).toContainText(
    "75%",
  );
  // Stage changes can't be edited or deleted.
  await expect(
    timeline(page)
      .first()
      .getByRole("button", { name: /Edit|Delete/ }),
  ).toHaveCount(0);

  await page
    .getByRole("group", { name: "Change stage" })
    .getByRole("button", { name: "Won" })
    .click();
  await expect(timeline(page).first()).toContainText(
    "Moved from Negotiation to Won",
  );
  await expect(page.getByRole("region", { name: "Details" })).toContainText(
    "100%",
  );
  await page.reload();
  await expect(timeline(page).first()).toContainText(
    "Moved from Negotiation to Won",
  );
});
