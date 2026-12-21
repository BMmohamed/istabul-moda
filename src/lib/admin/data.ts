import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CATEGORY_COLUMNS, PRODUCT_COLUMNS, likeTerm } from "@/lib/catalog";
import { normalizeSearch } from "@/lib/search";
import { SETTINGS_COLUMNS } from "@/lib/store-settings";
import { dbError } from "@/lib/supabase/server";
import type { OrderLine, OrderStatus } from "@/lib/orders";
import type { Category, CurrencyCode, Locale, Product, StoreSettings } from "@/types/store";

/*
 * Admin read models. Always run with the admin's cookie client (RLS sees inactive
 * rows), never cached, and ALWAYS server-paginated (25/page) — never the full table.
 */

export const ADMIN_PAGE_SIZE = 25;

type Raw = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const pageOf = (v: string | undefined) => {
  const n = Number.parseInt(v ?? "1", 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 10_000) : 1;
};

/* ---------------- Products ---------------- */

export interface AdminProductQuery {
  q?: string;
  cat?: string; // category id | "none"
  stock?: "in" | "out";
  status?: "active" | "hidden";
  tr?: "missing";
  page: number;
}

export function parseAdminProductQuery(p: Raw): AdminProductQuery {
  const stock = first(p.stock);
  const status = first(p.status);
  return {
    q: first(p.q)?.trim().slice(0, 80) || undefined,
    cat: first(p.cat)?.trim().slice(0, 40) || undefined,
    stock: stock === "in" || stock === "out" ? stock : undefined,
    status: status === "active" || status === "hidden" ? status : undefined,
    tr: first(p.tr) === "missing" ? "missing" : undefined,
    page: pageOf(first(p.page)),
  };
}

export type AdminProductRow = Pick<
  Product,
  "id" | "slug" | "sku" | "name_ar" | "name_en" | "base_price" | "compare_at_price" | "images" | "in_stock" | "is_active" | "is_featured" | "category_id" | "updated_at" | "subtitle_ar" | "subtitle_en"
> & { colors_count: number; sizes_count: number };

const UNTRANSLATED_OR =
  "name_en.is.null,name_en.eq.,and(subtitle_ar.neq.,subtitle_en.is.null),and(description_ar.neq.,description_en.is.null)";

export async function listAdminProducts(sb: SupabaseClient, q: AdminProductQuery) {
  let req = sb
    .from("products")
    .select(
      "id, slug, sku, name_ar, name_en, subtitle_ar, subtitle_en, base_price, compare_at_price, images, in_stock, is_active, is_featured, category_id, updated_at, colors, sizes",
      { count: "exact" },
    );
  if (q.cat === "none") req = req.is("category_id", null);
  else if (q.cat) req = req.eq("category_id", q.cat);
  if (q.stock) req = req.eq("in_stock", q.stock === "in");
  if (q.status) req = req.eq("is_active", q.status === "active");
  if (q.tr) req = req.or(UNTRANSLATED_OR);
  if (q.q) {
    for (const term of normalizeSearch(q.q).split(" ").filter(Boolean).slice(0, 6)) req = req.ilike("search_text", likeTerm(term));
  }
  const from = (q.page - 1) * ADMIN_PAGE_SIZE;
  const { data, count, error } = await req
    .order("updated_at", { ascending: false })
    .order("id")
    .range(from, from + ADMIN_PAGE_SIZE - 1);
  if (error) throw dbError("listAdminProducts", error);
  const items = (data ?? []).map(({ colors, sizes, ...r }) => ({
    ...r,
    base_price: Number(r.base_price),
    compare_at_price: r.compare_at_price == null ? null : Number(r.compare_at_price),
    colors_count: Array.isArray(colors) ? colors.length : 0,
    sizes_count: Array.isArray(sizes) ? sizes.length : 0,
  })) as AdminProductRow[];
  const total = count ?? 0;
  return { items, total, page: q.page, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) };
}

/** Ids of products that still need English (bulk auto-translate). Ids only — cheap. */
export async function listUntranslatedProductIds(sb: SupabaseClient, limit = 2000): Promise<string[]> {
  const { data, error } = await sb.from("products").select("id").or(UNTRANSLATED_OR).order("id").limit(limit);
  if (error) throw dbError("listUntranslatedProductIds", error);
  return (data ?? []).map((r) => r.id as string);
}

export async function getAdminProduct(sb: SupabaseClient, id: string): Promise<Product | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await sb.from("products").select(PRODUCT_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw dbError("getAdminProduct", error);
  if (!data) return null;
  const p = data as Product;
  return { ...p, base_price: Number(p.base_price), compare_at_price: p.compare_at_price == null ? null : Number(p.compare_at_price) };
}

/* ---------------- Categories ---------------- */

export async function listAdminCategories(sb: SupabaseClient): Promise<(Category & { product_count: number })[]> {
  const { data, error } = await sb.from("categories").select(`${CATEGORY_COLUMNS}, products(count)`).order("sort_order").order("name_ar");
  if (error) throw dbError("listAdminCategories", error);
  return (data ?? []).map(({ products, ...c }) => ({
    ...(c as Category),
    product_count: Array.isArray(products) ? Number((products[0] as { count?: number })?.count ?? 0) : 0,
  }));
}

/* ---------------- Orders ---------------- */

export interface AdminOrderQuery {
  q?: string;
  status?: OrderStatus;
  edited?: boolean;
  page: number;
}

const STATUSES: OrderStatus[] = ["pending", "confirmed", "shipped", "arrived", "delivered", "cancelled"];

export function parseAdminOrderQuery(p: Raw): AdminOrderQuery {
  const status = first(p.status) as OrderStatus | undefined;
  return {
    q: first(p.q)?.trim().slice(0, 60) || undefined,
    status: status && STATUSES.includes(status) ? status : undefined,
    edited: first(p.edited) === "1",
    page: pageOf(first(p.page)),
  };
}

export interface AdminOrder {
  id: string;
  invoice_code: string;
  edit_token: string;
  customer_name: string;
  city: string;
  address: string;
  notes: string | null;
  locale: Locale;
  items: OrderLine[];
  primary_currency: CurrencyCode;
  display_currency: CurrencyCode;
  exchange_rate_snapshot: number;
  total_base: number;
  total_secondary: number | null;
  status: OrderStatus;
  customer_edited_at: string | null;
  created_at: string;
  updated_at: string;
}

const ORDER_COLUMNS =
  "id, invoice_code, edit_token, customer_name, city, address, notes, locale, items, primary_currency, display_currency, exchange_rate_snapshot, total_base, total_secondary, status, customer_edited_at, created_at, updated_at";

const toOrder = (r: Record<string, unknown>): AdminOrder =>
  ({
    ...r,
    total_base: Number(r.total_base),
    total_secondary: r.total_secondary == null ? null : Number(r.total_secondary),
    exchange_rate_snapshot: Number(r.exchange_rate_snapshot),
  }) as AdminOrder;

export async function listAdminOrders(sb: SupabaseClient, q: AdminOrderQuery) {
  let req = sb.from("orders").select(ORDER_COLUMNS, { count: "exact" });
  if (q.status) req = req.eq("status", q.status);
  if (q.edited) req = req.not("customer_edited_at", "is", null);
  if (q.q) {
    const digits = q.q.replace(/^ist-?/i, "").trim();
    const term = likeTerm(q.q).replace(/[,()]/g, " ");
    req = /^\d{1,10}$/.test(digits)
      ? req.ilike("invoice_code", `%${digits}%`)
      : req.or(`customer_name.ilike.${term},city.ilike.${term}`);
  }
  const from = (q.page - 1) * ADMIN_PAGE_SIZE;
  const { data, count, error } = await req
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + ADMIN_PAGE_SIZE - 1);
  if (error) throw dbError("listAdminOrders", error);
  const total = count ?? 0;
  return { items: (data ?? []).map(toOrder), total, page: q.page, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) };
}

export async function getAdminOrder(sb: SupabaseClient, id: string): Promise<AdminOrder | null> {
  const { data, error } = await sb.from("orders").select(ORDER_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw dbError("getAdminOrder", error);
  return data ? toOrder(data) : null;
}

/* ---------------- Settings & KPIs ---------------- */

export async function getAdminSettings(sb: SupabaseClient): Promise<StoreSettings> {
  const { data, error } = await sb.from("store_settings").select(SETTINGS_COLUMNS).eq("id", 1).single();
  if (error) throw dbError("getAdminSettings", error);
  return { ...(data as StoreSettings), exchange_rate: Number((data as StoreSettings).exchange_rate) };
}

export interface DashboardStats {
  orders_total: number;
  orders_today: number;
  pending: number;
  confirmed: number;
  shipped: number;
  arrived: number;
  delivered: number;
  cancelled: number;
  customer_edited: number;
  stale_pending: number;
  revenue_30d: number;
  revenue_total: number;
  products_total: number;
  products_active: number;
  products_out: number;
  products_untranslated: number;
  categories_total: number;
}

export async function getDashboardStats(sb: SupabaseClient, staleDays: number): Promise<DashboardStats> {
  const { data, error } = await sb.rpc("admin_dashboard_stats", { p_stale_days: staleDays });
  if (error) throw dbError("admin_dashboard_stats", error);
  const raw = data as Record<string, number | string>;
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Number(v)])) as unknown as DashboardStats;
}
