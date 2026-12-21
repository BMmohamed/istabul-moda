import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { CATALOG_TAGS } from "@/lib/catalog";
import { SETTINGS_TAG } from "@/lib/store-settings";

/*
 * On-demand invalidation after every admin write (CLAUDE.md §3.4).
 *
 * Why tags AND paths: storefront pages read the `im_locale` / `im_currency` cookies,
 * so they render per request — the stale data lives in the `unstable_cache` DATA
 * cache (locale-neutral rows keyed by slug, tagged in src/lib/catalog.ts), not in a
 * per-locale HTML cache. `revalidateTag` purges those entries for BOTH languages at
 * once; `revalidatePath` additionally drops any Full Route / client Router Cache
 * entry so an admin who just saved sees fresh pages immediately.
 * Cached functions never read cookies, so one purge covers every locale/currency.
 */

export function revalidateProducts(slugs: (string | null | undefined)[] = []) {
  revalidateTag(CATALOG_TAGS.products);
  for (const slug of new Set(slugs.filter((s): s is string => !!s))) {
    revalidateTag(CATALOG_TAGS.product(slug));
    revalidatePath(`/product/${slug}`);
  }
  revalidatePath("/");
  revalidatePath("/wishlist");
}

export function revalidateCategories() {
  revalidateTag(CATALOG_TAGS.categories);
  // categories appear in the header, footer and every product page eyebrow
  revalidatePath("/", "layout");
}

export function revalidateSettings() {
  revalidateTag(SETTINGS_TAG);
  revalidatePath("/", "layout");
}

/** Restore / bulk operations: everything at once. */
export function revalidateEverything() {
  revalidateTag(CATALOG_TAGS.products);
  revalidateTag(CATALOG_TAGS.categories);
  revalidateTag(SETTINGS_TAG);
  revalidatePath("/", "layout");
}
