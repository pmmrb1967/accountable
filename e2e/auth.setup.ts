import { test as setup } from "@playwright/test";
import { SAM_SESSION } from "../playwright.config";
import { expect } from "./fixtures";
import { signIn } from "./helpers";

// Signs in as Sam Rivera through the sign-in screen once; every journey starts
// from this saved session (spec quality.md, End-to-end).
setup("sign in as Sam Rivera", async ({ page }) => {
  await page.goto("/");
  await signIn(page, "sam@accountable.example");
  await expect(
    page.getByRole("heading", { level: 1, name: /^Open pipeline/ }),
  ).toBeVisible();
  await page.context().storageState({ path: SAM_SESSION });
});
