import type { Page } from "@playwright/test";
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
