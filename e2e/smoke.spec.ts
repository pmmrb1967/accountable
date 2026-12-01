import { expect, test } from "./fixtures";

test("the app opens on the dashboard with every section in the top bar", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Sections" });
  for (const name of [
    "Dashboard",
    "Organizations",
    "Contacts",
    "Deals",
    "Pipeline",
  ]) {
    await expect(nav.getByRole("link", { name })).toBeVisible();
  }
  await expect(nav.getByRole("link", { name: "Dashboard" })).toHaveClass(
    /active/,
  );
});

test("an unknown address says the page was not found", async ({ page }) => {
  await page.goto("/nowhere");
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});
