// How this Accountable signs in, from the backend; open to everyone (spec R65).
import { localAuth } from "./local";
import { supabaseAuth } from "./supabase";
import type { AppConfig, AuthClient } from "./types";

export async function loadConfig(): Promise<AppConfig> {
  const response = await fetch("/api/config");
  if (!response.ok) throw new Error(`the server answered ${response.status}`);
  return (await response.json()) as AppConfig;
}

/** The sign-in client for this Accountable's mode. */
export async function authFor(config: AppConfig): Promise<AuthClient> {
  return config.sign_in === "local"
    ? localAuth()
    : supabaseAuth(config.supabase_url, config.supabase_publishable_key);
}
