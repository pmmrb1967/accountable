import { expect, test } from "@playwright/test";

test("the app loads and reaches the API", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Accountable API: ok" })).toBeVisible();
});
