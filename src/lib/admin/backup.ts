import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dbError } from "@/lib/supabase/server";

/*
 * Backup export helpers. Rows are read in 1,000-row chunks (PostgREST max) so a
 * 500+ product catalog and thousands of orders export completely.
 * Keep the format in sync with backupSchema (src/lib/schemas/admin.ts) and
 * scripts/backup-local.mjs.
 */

export const BACKUP_FORMAT = "istanbul-moda-backup" as const;

export async function fetchAll(sb: SupabaseClient, table: string, columns = "*", order = "id"): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = [];
  const CHUNK = 1000;
  for (let from = 0; ; from += CHUNK) {
    const { data, error } = await sb.from(table).select(columns).order(order).range(from, from + CHUNK - 1);
    if (error) throw dbError(`backup ${table}`, error);
    out.push(...((data ?? []) as unknown as Record<string, unknown>[]));
    if (!data || data.length < CHUNK) break;
  }
  return out;
}

const omit = (row: Record<string, unknown>, keys: string[]) => Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k)));

export async function buildBackup(sb: SupabaseClient) {
  const [categories, products, settingsRows, orders] = await Promise.all([
    fetchAll(sb, "categories"),
    fetchAll(sb, "products"),
    fetchAll(sb, "store_settings"),
    fetchAll(sb, "orders"),
  ]);
  return {
    format: BACKUP_FORMAT,
    version: 1 as const,
    exported_at: new Date().toISOString(),
    categories,
    // search_text is derived by a trigger; updated_at by a trigger
    products: products.map((p) => omit(p, ["search_text", "updated_at"])),
    store_settings: settingsRows[0] ? omit(settingsRows[0], ["id", "updated_at"]) : null,
    orders: orders.map((o) => omit(o, ["updated_at"])),
  };
}

/* ---------------- CSV ---------------- */

const cell = (v: unknown): string => {
  if (v == null) return "";
  const s = typeof v === "string" ? v : typeof v === "object" ? JSON.stringify(v) : String(v);
  // neutralise spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function productsCsv(products: Record<string, unknown>[], categories: Record<string, unknown>[]): string {
  const catSlug = new Map(categories.map((c) => [c.id as string, c.slug as string]));
  const header = [
    "id", "sku", "slug", "category", "name_ar", "name_en", "subtitle_ar", "subtitle_en",
    "base_price", "compare_at_price", "in_stock", "is_active", "is_featured", "sort_order",
    "colors_ar", "colors_en", "sizes", "images", "description_ar", "description_en", "updated_at",
  ];
  const rows = products.map((p) => {
    const colors = (p.colors as { name_ar: string; name_en?: string | null; in_stock?: boolean }[]) ?? [];
    const sizes = (p.sizes as { label_ar: string; in_stock?: boolean }[]) ?? [];
    return [
      p.id, p.sku, p.slug, catSlug.get(p.category_id as string) ?? "", p.name_ar, p.name_en, p.subtitle_ar, p.subtitle_en,
      p.base_price, p.compare_at_price, p.in_stock, p.is_active, p.is_featured, p.sort_order,
      colors.map((c) => `${c.name_ar}${c.in_stock === false ? " (نفد)" : ""}`).join(" | "),
      colors.map((c) => c.name_en ?? "").join(" | "),
      sizes.map((s) => `${s.label_ar}${s.in_stock === false ? " (نفد)" : ""}`).join(" | "),
      ((p.images as string[]) ?? []).join(" | "),
      p.description_ar, p.description_en, p.updated_at,
    ].map(cell).join(",");
  });
  // UTF-8 BOM so Excel opens Arabic text correctly; CRLF line endings for Excel.
  return "\uFEFF" + [header.join(","), ...rows].join("\r\n") + "\r\n";
}

export const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
