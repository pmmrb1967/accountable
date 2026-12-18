import { defineConfig } from "@playwright/test";
import os from "node:os";
import path from "node:path";

// The end-to-end tests use their own ports and their own database, so they never
// touch data/accountable.db or a running `npm run dev`.
const API_PORT = "8100";
const WEB_PORT = "5180";
const STANDIN_PORT = "8190";
/** The stand-in for OpenRouter that the backend under test calls (concern 32). */
export const STANDIN = `http://127.0.0.1:${STANDIN_PORT}`;
export const E2E_DB = path.join(os.tmpdir(), "accountable-e2e.db");
/** Sam Rivera's signed-in session, saved once by e2e/auth.setup.ts. */
export const SAM_SESSION = path.join(os.tmpdir(), "accountable-e2e-sam.json");

// Local sign-in: the tests never contact Supabase (spec R70).
const env = {
  ACCOUNTABLE_SIGN_IN: "local",
  ACCOUNTABLE_DB: E2E_DB,
  ACCOUNTABLE_API_PORT: API_PORT,
  ACCOUNTABLE_WEB_PORT: WEB_PORT,
};

// The backend gets a made-up key and the stand-in's address. Both are set here, and
// the environment wins over .env, so a real key in .env is never used (concern 32).
const backendEnv = {
  ...env,
  OPENROUTER_API_KEY: "e2e-made-up-key",
  OPENROUTER_BASE_URL: `${STANDIN}/api/v1`,
  OPENROUTER_MODEL: "openrouter/free",
};

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  // Generous: Vite compiles pages on first load, which is slow on some machines.
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "journeys",
      dependencies: ["setup"],
      use: { storageState: SAM_SESSION },
    },
  ],
  webServer: [
    {
      command: "node e2e/openrouter-standin.mjs",
      url: `${STANDIN}/__requests`,
      env: { STANDIN_PORT },
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command:
        "uv run --directory backend python -m accountable.seed --reset && uv run --directory backend python -m accountable.serve",
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: backendEnv,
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
