import type { Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";
import { drag, openSection } from "./helpers";

test.beforeAll(resetData);

const column = (page: Page, stage: string) =>
  page.locator(`section.column[data-stage="${stage}"]`);
const card = (page: Page, name: string) =>
  page.locator(".card[data-deal-id]", {
    has: page.getByRole("link", { name, exact: true }),
  });
const order = (page: Page, stage: string) =>
  column(page, stage)
    .locator(".card[data-deal-id]")
    .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
const money = (text: string) => Number(text.replace(/[^0-9]/g, ""));

test.beforeEach(async ({ page }) => {
  await openSection(page, "Pipeline");
});

test("dragging a card to another column changes its stage, probability and the totals (R39, R40)", async ({
  page,
}) => {
  const expectedBefore = money(
    await page.getByTestId("board-expected").innerText(),
  );
  const qualifiedBefore = money(
    await page.getByTestId("value-qualified").innerText(),
  );

  await drag(
    page,
    card(page, "Fleet tracking"),
    card(page, "ERP pilot"),
    "above",
  );

  const moved = card(page, "Fleet tracking");
  await expect(
    column(page, "qualified").locator(".card[data-deal-id]").first(),
  ).toHaveAttribute("aria-label", "Fleet tracking");
  await expect(moved).toContainText("25%");
  // $24,000 at 10% becomes $24,000 at 25%: $3,600 more expected.
  expect(money(await page.getByTestId("board-expected").innerText())).toBe(
    expectedBefore + 3600,
  );
  expect(
    money(await page.getByTestId("value-qualified").innerText()),
  ).toBeGreaterThan(qualifiedBefore);

  await page.reload();
  await expect(
    column(page, "qualified").locator(".card[data-deal-id]").first(),
  ).toHaveAttribute("aria-label", "Fleet tracking");

  await openSection(page, "Deals");
  await page
    .getByRole("searchbox", { name: "Search deals" })
    .fill("Fleet tracking");
  const row = page.getByRole("row", { name: /Fleet tracking/ });
  await expect(row).toContainText("Qualified");
  await expect(row).toContainText("25%");
});

test("cards stay where they are dropped in their own column, after a refresh", async ({
  page,
}) => {
  expect(await order(page, "proposal")).toEqual([
    "Compliance suite",
    "Supplier portal",
    "Data platform",
    "Store analytics",
    "Online store rebuild",
  ]);
  // Bottom card to the top.
  await drag(
    page,
    card(page, "Online store rebuild"),
    card(page, "Compliance suite"),
    "above",
  );
  await expect
    .poll(() => order(page, "proposal"))
    .toEqual([
      "Online store rebuild",
      "Compliance suite",
      "Supplier portal",
      "Data platform",
      "Store analytics",
    ]);
  // A card lower down, to the bottom.
  await drag(
    page,
    card(page, "Compliance suite"),
    card(page, "Store analytics"),
    "below",
  );
  await expect
    .poll(() => order(page, "proposal"))
    .toEqual([
      "Online store rebuild",
      "Supplier portal",
      "Data platform",
      "Store analytics",
      "Compliance suite",
    ]);
  await page.reload();
  await expect
    .poll(() => order(page, "proposal"))
    .toEqual([
      "Online store rebuild",
      "Supplier portal",
      "Data platform",
      "Store analytics",
      "Compliance suite",
    ]);
});

test("a card dropped in the middle of another column stays there", async ({
  page,
}) => {
  await drag(
    page,
    card(page, "Imaging upgrade"),
    card(page, "Contract renewal"),
    "below",
  );
  await expect
    .poll(() => order(page, "negotiation"))
    .toEqual([
      "Contract renewal",
      "Imaging upgrade",
      "Team seats",
      "Loan origination module",
      "Warehouse scanners",
      "Lab data migration",
    ]);
  await page.reload();
  await expect
    .poll(async () => (await order(page, "negotiation"))[1])
    .toBe("Imaging upgrade");
});

test("a deal added in a column starts at that stage (R41)", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Add deal in Negotiation" }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  await expect(panel.getByLabel("Stage")).toHaveValue("negotiation");
  await panel.getByLabel("Name", { exact: true }).fill("Depot expansion");
  await panel.getByLabel("Value (USD)").fill("30000");
  await panel.getByRole("button", { name: "Add deal" }).click();
  await expect(panel).toBeHidden();
  await expect(
    column(page, "negotiation").locator(".card[data-deal-id]").first(),
  ).toHaveAttribute("aria-label", "Depot expansion");
  await expect(card(page, "Depot expansion")).toContainText("75%");
});

test("a deal added in the Won column closes today and counts on the dashboard (R34, R43)", async ({
  page,
}) => {
  await openSection(page, "Dashboard");
  const wonBefore = money(await page.getByTestId("tile-won").innerText());
  await openSection(page, "Pipeline");
  await page.getByRole("button", { name: "Add deal in Won" }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  await panel.getByLabel("Name", { exact: true }).fill("Walk-in renewal");
  await panel.getByLabel("Value (USD)").fill("7000");
  await panel.getByRole("button", { name: "Add deal" }).click();
  await expect(panel).toBeHidden();
  await expect(card(page, "Walk-in renewal")).not.toContainText("—");
  await openSection(page, "Dashboard");
  await expect
    .poll(async () => money(await page.getByTestId("tile-won").innerText()))
    .toBe(wonBefore + 7000);
});

test("late deals stand out on their card", async ({ page }) => {
  await expect(card(page, "Booking portal")).toHaveClass(/late/);
  await expect(card(page, "Booking portal").getByText("Late")).toBeVisible();
  await expect(card(page, "ERP pilot").getByText("Late")).toHaveCount(0);
});

test("clicking a card opens the deal", async ({ page }) => {
  await card(page, "Patient analytics").click({ position: { x: 20, y: 60 } });
  await expect(
    page.getByRole("heading", { level: 1, name: "Patient analytics" }),
  ).toBeVisible();
});

test("the board changes the moment a card is dropped, before the server replies (R40)", async ({
  page,
}) => {
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/deals/*/move*", async (route) => {
    await held;
    await route.continue();
  });
  const countBefore = await page.getByTestId("value-new").innerText();

  await drag(
    page,
    card(page, "Clinic expansion pilot"),
    card(page, "Driver app"),
    "below",
    false,
  );

  // The server hasn't replied yet.
  await expect(
    column(page, "qualified").locator(".card[data-deal-id]", {
      hasText: "Clinic expansion pilot",
    }),
  ).toBeVisible();
  await expect(page.getByTestId("value-new")).not.toHaveText(countBefore);
  await page.waitForTimeout(1500);
  await expect(
    column(page, "qualified").locator(".card[data-deal-id]", {
      hasText: "Clinic expansion pilot",
    }),
  ).toBeVisible();

  const saved = page.waitForResponse((r) => r.url().includes("/move"));
  release();
  await saved;
  await expect(
    column(page, "qualified").locator(".card[data-deal-id]", {
      hasText: "Clinic expansion pilot",
    }),
  ).toBeVisible();
});

test("a move the server refuses puts the card back and says so", async ({
  page,
  consoleProblems,
}) => {
  await page.route("**/api/deals/*/move*", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Database is busy" }),
    }),
  );
  await drag(page, card(page, "POS rollout"), card(page, "ERP pilot"), "above");

  await expect(
    page.getByText("Couldn't move POS rollout: Database is busy"),
  ).toBeVisible();
  await expect(
    column(page, "new").locator(".card[data-deal-id]", {
      hasText: "POS rollout",
    }),
  ).toBeVisible();
  await expect(
    column(page, "qualified").locator(".card[data-deal-id]", {
      hasText: "POS rollout",
    }),
  ).toHaveCount(0);

  // The browser reports the refused request itself; that one is expected here.
  const expected = (p: string) => p.includes("status of 500");
  consoleProblems.splice(
    0,
    consoleProblems.length,
    ...consoleProblems.filter((p) => !expected(p)),
  );
});
