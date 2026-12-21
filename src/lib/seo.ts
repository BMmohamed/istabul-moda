import "server-only";
import type { Locale } from "@/types/store";

/**
 * Canonical public origin for metadata, sitemap and robots:
 * NEXT_PUBLIC_SITE_URL → Vercel production domain → Vercel deployment URL → localhost.
 */
export function siteUrl(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
    (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`) ||
    "http://localhost:3000";
  return new URL(raw.replace(/\/+$/, ""));
}

export const ogLocale = (l: Locale) => (l === "ar" ? "ar_SY" : "en_US");
export const ogAlternate = (l: Locale) => (l === "ar" ? "en_US" : "ar_SY");

/** Trim to a meta-description friendly length. */
export function clip(text: string | null | undefined, max = 160): string {
  const s = (text ?? "").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}
