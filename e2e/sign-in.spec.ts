import { SAM_SESSION } from "../playwright.config";
import { expect, test } from "./fixtures";
import { LOCAL_PASSWORD, openSection, signIn } from "./helpers";

// Starts signed out.
test.use({ storageState: { cookies: [], origins: [] } });

test("signed out, a page shows the sign-in screen and opens once signed in", async ({
  page,
}) => {
  await page.goto("/deals");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page).toHaveURL(/\/deals$/);
  await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(
    0,
  );
  await signIn(page, "sam@accountable.example");
  await expect(
    page.getByRole("heading", { level: 1, name: "Deals" }),
  ).toBeVisible();
});

test("a wrong password says so", async ({ page, consoleProblems }) => {
  await page.goto("/");
  await page.getByLabel("Email").fill("sam@accountable.example");
  await page.getByLabel("Password").fill(`${LOCAL_PASSWORD}-not`);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "That email and password don't match.",
  );
  // The browser logs the refused sign-in itself; that one line is expected.
  const refused =
    "error: Failed to load resource: the server responded with a status of 401 (Unauthorized)";
  expect(consoleProblems).toEqual([refused]);
  consoleProblems.length = 0;
});

test("the API refuses a request with no token", async ({ request }) => {
  const response = await request.get("/api/organizations");
  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ detail: "Sign in to continue." });
});

test.describe("signed in", () => {
  test.use({ storageState: SAM_SESSION });

  test("signing out shows the sign-in screen, and Back shows no data (R67)", async ({
    page,
  }) => {
    await page.goto("/");
    await openSection(page, "Organizations");
    await expect(
      page.getByRole("link", { name: "Atlas Freight" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Account menu, Sam Rivera" })
      .click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByText("Atlas Freight")).toHaveCount(0);
  });
});
