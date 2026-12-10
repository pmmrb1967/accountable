import type { Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";
import { authorization, openSection } from "./helpers";

test.beforeAll(resetData);

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")} USD`;

function localDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function dashboardData(page: Page) {
  const resp = await page.request.get(`/api/dashboard?today=${localDate(0)}`, {
    headers: await authorization(page),
  });
  return resp.json();
}

test("the app opens on the dashboard with sample data and every chart (R43–R48)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: /^Open pipeline, \$/ }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("img", { name: "Line chart of revenue won by month" })
      .locator("svg path.recharts-curve"),
  ).toBeVisible();
  await expect(
    page
      .getByRole("img", { name: "Bar chart of deals won by month" })
      .locator(".recharts-bar-rectangle")
      .first(),
  ).toBeVisible();
  await expect(
    page
      .getByRole("list", { name: "Open value by stage" })
      .getByRole("listitem"),
  ).toHaveCount(4);
  await expect(
    page
      .getByRole("list", { name: "Value that reached each stage" })
      .getByRole("listitem"),
  ).toHaveCount(5);
  await expect(page.getByRole("group", { name: "Overdue" })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Recent activity" }).getByRole("listitem"),
  ).toHaveCount(10);
});

test("the figures match the data (R49)", async ({ page }) => {
  await openSection(page, "Dashboard");
  const data = await dashboardData(page);
  await expect(page.getByTestId("tile-expected")).toHaveText(
    usd(data.tiles.expected_revenue),
  );
  await expect(page.getByTestId("tile-won")).toHaveText(
    usd(data.tiles.won_this_month_value),
  );
  await expect(page.getByTestId("tile-overdue")).toHaveText(
    String(data.tiles.overdue_follow_ups),
  );

  // The board's open figures agree with the dashboard's.
  await openSection(page, "Pipeline");
  await expect(page.getByTestId("board-expected")).toHaveText(
    usd(data.tiles.expected_revenue),
  );
  await expect(page.getByTestId("board-value")).toHaveText(
    usd(data.tiles.open_value),
  );
});

test("marking a follow-up done takes it off the dashboard", async ({
  page,
}) => {
  await openSection(page, "Dashboard");
  const overdue = page.getByRole("group", { name: "Overdue" });
  const before = Number(await page.getByTestId("tile-overdue").innerText());
  const first = overdue.getByRole("button", { name: /^Mark done: / }).first();
  const label = (await first.getAttribute("aria-label"))!;
  await first.click();
  await expect(page.getByRole("button", { name: label })).toHaveCount(0);
  await expect(page.getByTestId("tile-overdue")).toHaveText(String(before - 1));
});

test("a new follow-up and a deal marked won show on the dashboard", async ({
  page,
}) => {
  await openSection(page, "Dashboard");
  const wonBefore = await page.getByTestId("tile-won").innerText();

  // Log a follow-up on a contact.
  await openSection(page, "Contacts");
  await page.getByRole("link", { name: "Maya Singh" }).click();
  await page.getByRole("button", { name: "Log activity" }).click();
  const panel = page.getByRole("dialog", { name: "Log activity" });
  await panel.getByLabel("What happened").fill("Send the bike shop proposal");
  await panel.getByLabel("Follow-up date").fill(localDate(3));
  await panel.getByRole("button", { name: "Log activity" }).click();
  await expect(panel).toBeHidden();

  // Mark a deal won from its page.
  await openSection(page, "Deals");
  await page
    .getByRole("searchbox", { name: "Search deals" })
    .fill("Patient analytics");
  await page
    .getByRole("link", { name: "Patient analytics", exact: true })
    .click();
  await page
    .getByRole("group", { name: "Change stage" })
    .getByRole("button", { name: "Won" })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Timeline" })
      .getByRole("listitem")
      .first(),
  ).toContainText("Moved from Qualified to Won");

  await openSection(page, "Dashboard");
  await expect(page.getByRole("group", { name: "Coming up" })).toContainText(
    "Send the bike shop proposal",
  );
  await expect(page.getByTestId("tile-won")).not.toHaveText(wonBefore);
  await expect(
    page.getByRole("region", { name: "Recent activity" }),
  ).toContainText("Patient analytics moved from Qualified to Won");
});
