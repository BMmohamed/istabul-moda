import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/*
 * Guards /admin/* and /api/admin/* (CLAUDE.md §5.6):
 *   1. refreshes the Supabase Auth cookie session,
 *   2. verifies the JWT signature with getClaims() (pages/actions re-check with getUser),
 *   3. requires a row in `admin_users` (RLS: a user can only read their own row).
 * Pages redirect to /admin/login; API routes answer 401/403 JSON.
 * Every handler re-checks with requireAdmin() as defense in depth.
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/admin");
  const isLogin = pathname === "/admin/login";

  let res = NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    // Fail loudly — never serve the admin without a database.
    return NextResponse.json({ ok: false, code: "misconfigured" }, { status: 500 });
  }

  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) req.cookies.set(name, value);
        res = NextResponse.next({ request: req });
        for (const { name, value, options } of list) res.cookies.set(name, value, options);
      },
    },
  });

  // getClaims() verifies the JWT signature (locally with the project's asymmetric
  // signing keys, cached JWKS; falls back to the Auth server for legacy secrets) and
  // refreshes an expired session — much faster than a getUser() round trip per click.
  const { data: claimsData } = await sb.auth.getClaims();
  const userId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;
  const user = userId ? { id: userId } : null;

  let isAdmin = false;
  if (user) {
    const { data } = await sb.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
    isAdmin = !!data;
  }

  const withCookies = (out: NextResponse) => {
    for (const c of res.cookies.getAll()) out.cookies.set(c);
    out.headers.set("X-Robots-Tag", "noindex, nofollow");
    out.headers.set("Cache-Control", "private, no-store");
    return out;
  };

  if (isLogin) {
    if (isAdmin) return withCookies(NextResponse.redirect(new URL("/admin", req.url)));
    return withCookies(res);
  }

  if (!isAdmin) {
    if (isApi) {
      return withCookies(
        NextResponse.json({ ok: false, code: user ? "forbidden" : "unauthenticated" }, { status: user ? 403 : 401 }),
      );
    }
    const login = new URL("/admin/login", req.url);
    if (pathname !== "/admin") login.searchParams.set("next", pathname);
    if (user) login.searchParams.set("error", "not_admin");
    return withCookies(NextResponse.redirect(login));
  }

  return withCookies(res);
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/admin/:path*"],
  runtime: "nodejs",
};
