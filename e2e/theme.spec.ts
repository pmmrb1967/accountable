import type { Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";
import { openSection } from "./helpers";

test.beforeAll(resetData);

const DARK_PAGE = "rgb(4, 35, 46)"; // #04232E

const html = (page: Page) => page.locator("html");
const toggle = (page: Page, name: "Dark mode" | "Light mode") =>
  page.getByRole("button", { name, exact: true });

async function expectMode(page: Page, mode: "light" | "dark") {
  await expect(html(page)).toHaveAttribute("data-theme", mode);
  await expect(
    toggle(page, mode === "dark" ? "Light mode" : "Dark mode"),
  ).toBeVisible();
}

test("dark mode switches at once, follows every section and is remembered", async ({
  page,
}) => {
  await page.goto("/");
  await expectMode(page, "light");

  await toggle(page, "Dark mode").click();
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

  await toggle(page, "Light mode").click();
  await expectMode(page, "light");
  await page.reload();
  await expectMode(page, "light");
});

test("the remembered mode applies before the app's code runs, so light never flashes", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await toggle(page, "Dark mode").click();
  await expectMode(page, "dark");

  // A second page, outside the console check, with the app's code blocked:
  // only the inline script in index.html can set the mode there.
  const bare = await context.newPage();
  await bare.route("**/src/main.tsx", (route) => route.abort());
  await bare.goto("/");
  await expect(html(bare)).toHaveAttribute("data-theme", "dark");
  await bare.close();
});
