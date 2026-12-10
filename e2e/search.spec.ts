import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { openSection } from "./helpers";

// The top bar's search (spec R71–R74, criterion 4). Reads the sample data only.

const box = (page: Page) => page.getByRole("combobox", { name: "Search" });
const group = (page: Page, name: string) => page.getByRole("group", { name });

test("finds an organization, a contact and a deal by part of a name, in another case", async ({
  page,
}) => {
  await openSection(page, "Pipeline");
  await box(page).fill("ATLAS");
  await expect(
    group(page, "Organizations").getByRole("option", { name: /Atlas Freight/ }),
  ).toBeVisible();

  await box(page).fill("johans");
  await expect(
    group(page, "Contacts").getByRole("option", { name: /Ella Johansson/ }),
  ).toBeVisible();

  await box(page).fill("Contract RENEW");
  const deal = group(page, "Deals").getByRole("option", {
    name: /Contract renewal/,
  });
  await expect(deal).toBeVisible();
  await deal.click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Contract renewal" }),
  ).toBeVisible();
  await expect(box(page)).toHaveValue("");
});

test("opens a result from the keyboard, with / to start", async ({ page }) => {
  await openSection(page, "Dashboard");
  await page.keyboard.press("/");
  await expect(box(page)).toBeFocused();
  await page.keyboard.type("atlas");
  await expect(
    group(page, "Organizations").getByRole("option").first(),
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { level: 1, name: "Atlas Freight" }),
  ).toBeVisible();
});

test("says when nothing matches", async ({ page }) => {
  await openSection(page, "Deals");
  await box(page).fill("zzzz");
  await expect(page.getByText('Nothing matches "zzzz"')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText('Nothing matches "zzzz"')).toHaveCount(0);
});
