import type { Browser, Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";
import { drag, openSection, signIn } from "./helpers";

// Who added and last changed each record (spec R69, R80, R81, criterion 3).

test.beforeEach(() => resetData());

/** Someone else, signed in in a browser context of their own. */
async function signedInAs(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  const page = await context.newPage();
  await page.goto("/");
  await signIn(page, email);
  return page;
}

const details = (page: Page) => page.getByRole("region", { name: "Details" });
const timeline = (page: Page) =>
  page.getByRole("region", { name: "Timeline" }).getByRole("listitem");

test("a record shows who added it, and who changed it last", async ({
  page,
  browser,
}) => {
  await openSection(page, "Organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const panel = page.getByRole("dialog", { name: "Add organization" });
  await panel.getByLabel("Name").fill("Northwind Labs");
  await panel.getByRole("button", { name: "Add organization" }).click();
  await expect(panel).toBeHidden();
  await page.getByRole("link", { name: "Northwind Labs" }).click();
  await expect(details(page)).toContainText("Added by Sam Rivera on");
  await expect(details(page)).not.toContainText("Last changed");
  const address = page.url();

  const alex = await signedInAs(browser, "alex@accountable.example");
  await alex.goto(address);
  await alex.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = alex.getByRole("dialog", { name: "Edit Northwind Labs" });
  await edit.getByLabel("Industry").fill("Robotics");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(details(alex)).toContainText("Last changed by Alex Chen on");
  await alex.context().close();

  await page.reload();
  await expect(details(page)).toContainText(
    /Added by Sam Rivera on .+ · Last changed by Alex Chen on/,
  );
});

test("sample records say Sample data", async ({ page }) => {
  await openSection(page, "Organizations");
  await page.getByRole("link", { name: "Atlas Freight" }).click();
  await expect(details(page)).toContainText("Added by Sample data on");
});

test("an activity logged on a deal names who added it, on the deal and the contact", async ({
  page,
}) => {
  await openSection(page, "Deals");
  await page
    .getByRole("searchbox", { name: "Search deals" })
    .fill("Contract renewal");
  await page
    .getByRole("link", { name: "Contract renewal", exact: true })
    .click();
  await page.getByRole("button", { name: "Log activity" }).click();
  const panel = page.getByRole("dialog", { name: "Log activity" });
  await panel.getByLabel("What happened").fill("Asked about the two-year term");
  await panel.getByRole("button", { name: "Log activity" }).click();
  await expect(panel).toBeHidden();
  await expect(timeline(page).first()).toContainText("Note · Sam Rivera ·");

  await details(page).getByRole("link", { name: "Ella Johansson" }).click();
  const entry = timeline(page).filter({
    hasText: "Asked about the two-year term",
  });
  await expect(entry).toContainText("Sam Rivera");
});

test("a deal dragged on the board names who moved it", async ({
  page,
  browser,
}) => {
  const alex = await signedInAs(browser, "alex@accountable.example");
  await openSection(alex, "Pipeline");
  const card = (name: string) =>
    alex.locator(".card[data-deal-id]", {
      has: alex.getByRole("link", { name, exact: true }),
    });
  await drag(alex, card("Fleet tracking"), card("ERP pilot"), "above");
  await alex.context().close();

  await openSection(page, "Deals");
  await page
    .getByRole("searchbox", { name: "Search deals" })
    .fill("Fleet tracking");
  await page.getByRole("link", { name: "Fleet tracking", exact: true }).click();
  await expect(timeline(page).first()).toContainText(
    "Stage change · Alex Chen ·",
  );
});
