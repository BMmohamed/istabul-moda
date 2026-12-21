import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { CATALOG_TAGS } from "@/lib/catalog";
import { siteUrl } from "@/lib/seo";
import { supabaseServer } from "@/lib/supabase/server";

// Rendered per request (never at build time) from a cached, tag-invalidated query:
// admin product/category writes purge it via revalidateTag; otherwise hourly.
export const dynamic = "force-dynamic";

const CHUNK = 1000;
const MAX = 20_000;

const sitemapEntries = unstable_cache(
  async (origin: string): Promise<MetadataRoute.Sitemap> => {
  const base = new URL(origin);
  const sb = supabaseServer();
  const entries: MetadataRoute.Sitemap = [{ url: base.origin + "/", changeFrequency: "daily", priority: 1 }];

  const { data: cats, error: catErr } = await sb.from("categories").select("slug").eq("is_active", true).order("sort_order");
  if (catErr) throw new Error(`[sitemap] categories: ${catErr.message}`);
  for (const c of cats ?? []) entries.push({ url: `${base.origin}/?cat=${encodeURIComponent(c.slug)}`, changeFrequency: "weekly", priority: 0.6 });

  for (let from = 0; from < MAX; from += CHUNK) {
    const { data, error } = await sb
      .from("products")
      .select("slug, updated_at")
      .eq("is_active", true)
      .order("id")
      .range(from, from + CHUNK - 1);
    if (error) throw new Error(`[sitemap] products: ${error.message}`);
    for (const p of data ?? []) {
      entries.push({ url: `${base.origin}/product/${p.slug}`, lastModified: p.updated_at, changeFrequency: "weekly", priority: 0.8 });
    }
    if (!data || data.length < CHUNK) break;
  }
  return entries;
  },
  ["sitemap"],
  { tags: [CATALOG_TAGS.products, CATALOG_TAGS.categories], revalidate: 3600 },
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapEntries(siteUrl().origin);
}
