import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

let client: SupabaseClient | null = null;

/**
 * Anonymous (publishable-key) client for server code. All reads go through RLS
 * (`is_active` rows only); orders are reached only via the security-definer RPCs.
 */
export function supabaseServer(): SupabaseClient {
  if (client) return client;
  const { url, key } = supabaseEnv();
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  return client;
}

/** Throws a readable error for a failed Supabase call (never swallow DB errors). */
export function dbError(where: string, error: { message: string; code?: string }): Error {
  return new Error(`[supabase] ${where}: ${error.message}${error.code ? ` (${error.code})` : ""}`);
}
