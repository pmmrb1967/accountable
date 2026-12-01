import { defineConfig } from "@playwright/test";
import os from "node:os";
import path from "node:path";

// The end-to-end tests use their own ports and their own database, so they never
// touch data/accountable.db or a running `npm run dev`.
const API_PORT = "8100";
const WEB_PORT = "5180";
export const E2E_DB = path.join(os.tmpdir(), "accountable-e2e.db");

const env = {
  ACCOUNTABLE_DB: E2E_DB,
  ACCOUNTABLE_API_PORT: API_PORT,
  ACCOUNTABLE_WEB_PORT: WEB_PORT,
};

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  // On CI, also write an HTML report, which the workflow uploads when the run fails.
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : [["list"]],
  // Generous: Vite compiles pages on first load, which is slow on some machines.
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command:
        "uv run --directory backend python -m accountable.seed --reset && uv run --directory backend python -m accountable.serve",
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "npm run dev -w frontend -- --host 127.0.0.1 --bypass-lock",
      url: `http://127.0.0.1:${WEB_PORT}`,
      env,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
