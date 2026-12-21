import type { NextConfig } from "next";

// FAIL LOUDLY: NEXT_PUBLIC_* values are inlined at build time, so a build without them would
// "succeed" and then break every request. Refuse to build/start instead (CLAUDE.md §3.4).
if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
  throw new Error(
    "[istanbul-moda] NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set (see .env.example).",
  );
}

// Product images may be served from the Supabase `store-media` bucket (Phase 3 upload script).
const supabaseHost = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : null;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/store-media/**" }]
      : [],
  },
};

export default nextConfig;
