import { test as base, expect } from "@playwright/test";
import { execSync } from "node:child_process";
import { E2E_DB } from "../playwright.config";

/** Reset the end-to-end database to the sample data. Never touches data/accountable.db. */
export function resetData() {
  execSync("uv run --directory backend python -m accountable.seed --reset", {
    env: {
      ...process.env,
      ACCOUNTABLE_SIGN_IN: "local",
      ACCOUNTABLE_DB: E2E_DB,
    },
    stdio: "pipe",
  });
}

/** Every test fails on a console error or warning in the browser (R55). */
export const test = base.extend<{ consoleProblems: string[] }>({
  consoleProblems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error" || msg.type() === "warning")
          problems.push(`${msg.type()}: ${msg.text()}`);
      });
      page.on("pageerror", (err) => problems.push(`pageerror: ${err.message}`));
      await use(problems);
      expect(problems, "browser console errors or warnings").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
