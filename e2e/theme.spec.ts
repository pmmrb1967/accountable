import type { Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";
import { openSection } from "./helpers";

test.beforeAll(resetData);

const DARK_PAGE = "rgb(4, 35, 46)"; // #04232E

const html = (page: Page) => page.locator("html");

/** Chooses a theme in the user menu (spec R60, R75). */
async function choose(page: Page, theme: "Light" | "Dark" | "System") {
  await page.getByRole("button", { name: /^Account menu/ }).click();
  await page.getByRole("menuitemradio", { name: theme }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

async function expectMode(page: Page, mode: "light" | "dark") {
  await expect(html(page)).toHaveAttribute("data-theme", mode);
}

test("dark mode switches at once, follows every section and is remembered", async ({
  page,
}) => {
  await page.goto("/");
  await expectMode(page, "light");

  await choose(page, "Dark");
  await expectMode(page, "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_PAGE);

  await openSection(page, "Pipeline");
  await expectMode(page, "dark");
  await page.getByRole("button", { name: "Add deal", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Cancel" }).click();
  await expect(panel).toBeHidden();
  await expectMode(page, "dark");

  await openSection(page, "Deals");
  await page.getByRole("button", { name: "Delete Team seats" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Delete Team seats?" });
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(confirm).toBeHidden();
  await expectMode(page, "dark");

  await page.reload();
  await expectMode(page, "dark");

  await choose(page, "Light");
  await expectMode(page, "light");
  await page.reload();
  await expectMode(page, "light");
});

test("System follows the device, live and after a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expectMode(page, "light");
  await choose(page, "System");
  await expectMode(page, "dark");
  await page.getByRole("button", { name: /^Account menu/ }).click();
  await expect(
    page.getByRole("menuitemradio", { name: "System" }),
  ).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");

  await page.emulateMedia({ colorScheme: "light" });
  await expectMode(page, "light");
  await page.reload();
  await expectMode(page, "light");

  await page.emulateMedia({ colorScheme: "dark" });
  await expectMode(page, "dark");
  await page.reload();
  await expectMode(page, "dark");
  await choose(page, "Light");
  await expectMode(page, "light");
});

test("the remembered mode applies before the app's code runs, so light never flashes", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await choose(page, "Dark");
  await expectMode(page, "dark");

  // A second page, outside the console check, with the app's code blocked:
  // only the inline script in index.html can set the mode there.
  const bare = await context.newPage();
  await bare.route("**/src/main.tsx", (route) => route.abort());
  await bare.goto("/");
  await expect(html(bare)).toHaveAttribute("data-theme", "dark");
  await bare.close();
});
