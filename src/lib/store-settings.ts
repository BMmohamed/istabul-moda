import "server-only";
import { unstable_cache } from "next/cache";
import { dbError, supabaseServer } from "@/lib/supabase/server";
import type { StoreSettings } from "@/types/store";

export const SETTINGS_TAG = "store-settings";

export const SETTINGS_COLUMNS =
  "store_name_ar, store_name_en, tagline_ar, tagline_en, announcement_ar, announcement_en, hero_badge_ar, hero_badge_en, hero_title_ar, hero_title_en, logo_url, hero_image_url, whatsapp_number, primary_currency, secondary_currency, enable_dual_currency, exchange_rate, default_currency, instagram_url, facebook_url";

/**
 * Single-row `store_settings` (id = 1). Cached briefly and tagged so /admin/settings
 * (Phase 5) can revalidateTag(SETTINGS_TAG). Order totals never use this cache —
 * `create_verified_order` reads the live row inside the database.
 */
export const getStoreSettings = unstable_cache(
  async (): Promise<StoreSettings> => {
    const { data, error } = await supabaseServer().from("store_settings").select(SETTINGS_COLUMNS).eq("id", 1).maybeSingle();
    if (error) throw dbError("getStoreSettings", error);
    if (!data) throw new Error("[supabase] store_settings row (id = 1) is missing — run supabase/migrations/003_seed_data.sql");
    const row = data as StoreSettings;
    return { ...row, exchange_rate: Number(row.exchange_rate) };
  },
  ["store-settings"],
  { tags: [SETTINGS_TAG], revalidate: 60 },
);
