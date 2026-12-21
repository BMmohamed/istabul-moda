import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

/**
 * Cookie-session Supabase client for admin Server Components, Server Actions and
 * /api/admin/* routes. Runs as the signed-in user, so every read/write goes through
 * RLS (`is_admin()`), never a service-role key. Never cached.
 */
export async function supabaseAuthServer(): Promise<SupabaseClient> {
  const { url, key } = supabaseEnv();
  const jar = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          // Server Components cannot set cookies; middleware refreshes the session instead.
        }
      },
    },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

export class AdminAuthError extends Error {
  constructor(public status: 401 | 403) {
    super(status === 401 ? "unauthenticated" : "forbidden");
  }
}

/**
 * Verifies the session with Supabase Auth AND membership in `admin_users`.
 * Wrapped in React `cache()` so the layout, the page and its components share ONE
 * check per request instead of repeating the round trips to Supabase.
 */
export const requireAdmin = cache(async (): Promise<{ sb: SupabaseClient; user: User }> => {
  const sb = await supabaseAuthServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) throw new AdminAuthError(401);
  const { data, error } = await sb.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (error || !data) throw new AdminAuthError(403);
  return { sb, user };
});

/** For route handlers: the admin client, or a ready 401/403 JSON response. */
export async function adminRoute(): Promise<{ sb: SupabaseClient; user: User; res?: never } | { res: NextResponse; sb?: never; user?: never }> {
  try {
    return await requireAdmin();
  } catch (e) {
    const status = e instanceof AdminAuthError ? e.status : 401;
    return { res: NextResponse.json({ ok: false, code: status === 401 ? "unauthenticated" : "forbidden" }, { status }) };
  }
}
