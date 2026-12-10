import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";

/** Go to a section from the top bar and wait for its data. */
export async function openSection(page: Page, name: string) {
  if (page.url() === "about:blank") await page.goto("/");
  await page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("link", { name })
    .click();
  // The dashboard's page title is its headline, "Open pipeline, …".
  const title = name === "Dashboard" ? /^Open pipeline/ : name;
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  await expect(page.getByText("Loading…")).toHaveCount(0);
}

/** The text of the first column of every row in the table. */
export async function firstColumn(page: Page): Promise<string[]> {
  return page.locator("table.table tbody tr td:first-child").allInnerTexts();
}

/** The signed-in page's token, for calling the API directly. */
export async function authorization(page: Page) {
  const token = await page.evaluate(() =>
    localStorage.getItem("accountable-session"),
  );
  return { Authorization: `Bearer ${token}` };
}

/** The local accounts' password (spec R70). */
export const LOCAL_PASSWORD = "accountable";

/** Signs in through the sign-in screen, which must be showing. */
export async function signIn(page: Page, email: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(LOCAL_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toHaveCount(0);
}

/** Drag a card with the mouse and drop it above or below another card. */
export async function drag(
  page: Page,
  source: Locator,
  target: Locator,
  where: "above" | "below",
  wait = true,
) {
  // Bring both cards into view, as a person would, away from the auto-scroll edges.
  const a = (await source.boundingBox())!;
  const b = (await target.boundingBox())!;
  await page.evaluate((y) => window.scrollBy(0, y), Math.min(a.y, b.y) - 150);
  const s = (await source.boundingBox())!;
  await page.mouse.move(s.x + s.width / 2, s.y + 12);
  await page.mouse.down();
  await page.mouse.move(s.x + s.width / 2 + 8, s.y + 20, { steps: 4 });
  const t = (await target.boundingBox())!;
  const y = where === "above" ? t.y + 4 : t.y + t.height - 4;
  await page.mouse.move(t.x + t.width / 2, y, { steps: 25 });
  const t2 = (await target.boundingBox())!;
  const y2 = where === "above" ? t2.y + 4 : t2.y + t2.height - 4;
  await page.mouse.move(t2.x + t2.width / 2, y2, { steps: 10 });
  const saved = wait
    ? page.waitForResponse(
        (r) => r.url().includes("/move") && r.request().method() === "POST",
      )
    : null;
  await page.mouse.up();
  await saved;
}
