import { NextResponse, type NextRequest } from "next/server";
import { formatMoney } from "@/lib/currency";
import { createVerifiedOrder } from "@/lib/orders";
import { whatsappHref } from "@/lib/query-url";
import { createOrderSchema } from "@/lib/schemas/order";
import { orderTrackingUrl } from "@/lib/site-url";
import { buildCreateOrderMessage } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

const STATUS: Record<string, number> = { validation: 400, stock: 409, no_whatsapp: 503, server: 500 };

/**
 * Accepts ONLY ids / variant names / quantities + delivery details (never prices).
 * `create_verified_order` (security definer) prices every line from `products`, checks
 * stock, locks the exchange rate, assigns IST-XXXX + edit token and stores the snapshot.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, code: "validation" }, 400);
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) return json({ ok: false, code: "validation" }, 400);
  const input = parsed.data;

  let order;
  try {
    order = await createVerifiedOrder(input);
  } catch (err) {
    console.error(err);
    return json({ ok: false, code: "server" }, 500);
  }

  if (!order.ok) {
    return json({ ok: false, code: order.code, unavailable: order.unavailable }, STATUS[order.code] ?? 500);
  }

  const trackingUrl = orderTrackingUrl(req, order.invoice_code, order.edit_token);
  const totalDisplay = order.display_currency === order.primary_currency ? order.total_base : (order.total_secondary ?? order.total_base);

  const message = buildCreateOrderMessage({
    storeName: order.store_name_ar,
    invoiceCode: order.invoice_code,
    customerName: input.customer_name,
    region: input.region_or_city,
    address: input.address,
    notes: input.notes || null,
    lines: order.items.map((l) => ({
      name_ar: l.name_ar,
      color_ar: l.color_name_ar,
      size_ar: l.size_label_ar,
      quantity: l.quantity,
      unit_base: Number(l.unit_price),
      line_base: Number(l.line_total),
    })),
    baseCurrency: order.primary_currency,
    totalBase: Number(order.total_base),
    displayCurrency: order.secondary_currency && order.total_secondary != null ? order.secondary_currency : order.primary_currency,
    totalDisplay: Number(order.total_secondary ?? order.total_base),
    customerLocale: input.locale,
    trackingUrl,
  });

  return json({
    ok: true,
    invoice_code: order.invoice_code,
    edit_token: order.edit_token,
    tracking_url: trackingUrl,
    whatsapp_url: whatsappHref(order.whatsapp_number, message),
    total_base: Number(order.total_base),
    total_display: formatMoney(Number(totalDisplay), order.display_currency, input.locale),
  });
}
