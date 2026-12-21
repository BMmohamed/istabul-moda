/**
 * Supabase connection settings. FAILS LOUDLY when missing — the storefront never
 * falls back to mock data or placeholder values (CLAUDE.md §3.4).
 */
export function supabaseEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "[istanbul-moda] Missing Supabase env vars: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY " +
        "(see .env.example). Refusing to run without a database.",
    );
  }
  return { url, key };
}
