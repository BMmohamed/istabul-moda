import "server-only";
import { dbError, supabaseServer } from "@/lib/supabase/server";
import type { CurrencyCode, Locale } from "@/types/store";

/** One line of the immutable order snapshot written by `_price_order_items` (SQL). */
export interface OrderLine {
  product_id: string;
  slug: string;
  sku: string | null;
  name_ar: string;
  name_en: string | null;
  image: string | null;
  color_name_ar: string | null;
  color_name_en: string | null;
  color_hex: string | null;
  size_label_ar: string | null;
  size_label_en: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export type OrderStatus = "pending" | "confirmed" | "shipped" | "arrived" | "delivered" | "cancelled";

export type RpcFailure = { ok: false; code: "validation" | "stock" | "no_whatsapp" | "server" | "not_found" | "locked"; unavailable?: string[]; status?: OrderStatus };

export interface CreatedOrder {
  ok: true;
  invoice_code: string;
  edit_token: string;
  items: OrderLine[];
  total_base: number;
  total_secondary: number | null;
  primary_currency: CurrencyCode;
  secondary_currency: CurrencyCode | null;
  display_currency: CurrencyCode;
  exchange_rate: number;
  whatsapp_number: string;
  store_name_ar: string;
}

/** Public view of an order (address masked once delivered/cancelled). */
export interface PublicOrder {
  invoice_code: string;
  status: OrderStatus;
  customer_name: string;
  city: string;
  address: string | null;
  address_masked: boolean;
  notes: string | null;
  locale: Locale;
  items: OrderLine[];
  primary_currency: CurrencyCode;
  display_currency: CurrencyCode;
  exchange_rate: number;
  total_base: number;
  total_secondary: number | null;
  customer_edited_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateOrderArgs {
  customer_name: string;
  region_or_city: string;
  address: string;
  notes: string;
  display_currency: CurrencyCode;
  locale: Locale;
  items: { product_id: string; color_name_ar?: string | null; size_label_ar?: string | null; quantity: number }[];
}

/** Calls the security-definer RPC — the DB prices, validates stock and numbers the invoice. */
export async function createVerifiedOrder(a: CreateOrderArgs): Promise<CreatedOrder | RpcFailure> {
  const { data, error } = await supabaseServer().rpc("create_verified_order", {
    p_customer_name: a.customer_name,
    p_region_or_city: a.region_or_city,
    p_address: a.address,
    p_notes: a.notes,
    p_display_currency: a.display_currency,
    p_locale: a.locale,
    p_items: a.items.map((i) => ({
      product_id: i.product_id,
      color_name_ar: i.color_name_ar ?? null,
      size_label_ar: i.size_label_ar ?? null,
      quantity: i.quantity,
    })),
  });
  if (error) throw dbError("create_verified_order", error);
  return data as CreatedOrder | RpcFailure;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE = /^IST-\d{4,10}$/i;

export function isValidOrderRef(code: string, token: string | null | undefined): token is string {
  return CODE.test(code) && !!token && UUID.test(token);
}

/** Returns null unless BOTH the invoice code and its edit token match. */
export async function getOrderByToken(code: string, token: string): Promise<PublicOrder | null> {
  if (!isValidOrderRef(code, token)) return null;
  const { data, error } = await supabaseServer().rpc("get_order_by_token", { p_code: code, p_token: token });
  if (error) throw dbError("get_order_by_token", error);
  return (data as PublicOrder | null) ?? null;
}

export interface UpdatedOrder {
  ok: true;
  invoice_code: string;
  status: OrderStatus;
  previous: { customer_name: string; city: string; address: string; notes: string | null; items: OrderLine[]; total_base: number; total_secondary: number | null };
  items: OrderLine[];
  total_base: number;
  total_secondary: number | null;
  primary_currency: CurrencyCode;
  display_currency: CurrencyCode;
  customer_edited_at: string;
}

export interface CancelledOrder {
  ok: true;
  invoice_code: string;
  status: "cancelled";
  total_base: number;
  primary_currency: CurrencyCode;
}

export async function updatePendingOrder(
  code: string,
  token: string,
  a: Omit<CreateOrderArgs, "display_currency" | "locale">,
): Promise<UpdatedOrder | RpcFailure> {
  const { data, error } = await supabaseServer().rpc("update_pending_order", {
    p_code: code,
    p_token: token,
    p_customer_name: a.customer_name,
    p_region_or_city: a.region_or_city,
    p_address: a.address,
    p_notes: a.notes,
    p_items: a.items.map((i) => ({
      product_id: i.product_id,
      color_name_ar: i.color_name_ar ?? null,
      size_label_ar: i.size_label_ar ?? null,
      quantity: i.quantity,
    })),
  });
  if (error) throw dbError("update_pending_order", error);
  return data as UpdatedOrder | RpcFailure;
}

export async function cancelPendingOrder(code: string, token: string): Promise<CancelledOrder | RpcFailure> {
  const { data, error } = await supabaseServer().rpc("cancel_pending_order", { p_code: code, p_token: token });
  if (error) throw dbError("cancel_pending_order", error);
  return data as CancelledOrder | RpcFailure;
}

/** Snapshot line → WhatsApp message line. */
export function toMessageLine(l: OrderLine) {
  return {
    name_ar: l.name_ar,
    color_ar: l.color_name_ar,
    size_ar: l.size_label_ar,
    quantity: l.quantity,
    unit_base: Number(l.unit_price),
    line_base: Number(l.line_total),
  };
}
