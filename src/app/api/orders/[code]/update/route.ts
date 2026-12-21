import type { NextRequest } from "next/server";
import { getOrderByToken, isValidOrderRef, toMessageLine, updatePendingOrder } from "@/lib/orders";
import { orderJson, routeCode, settingsAndContact } from "@/lib/order-response";
import { whatsappHref } from "@/lib/query-url";
import { updateOrderSchema } from "@/lib/schemas/order";
import { orderTrackingUrl } from "@/lib/site-url";
import { buildUpdateOrderMessage, summarizeChanges } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

const STATUS: Record<string, number> = { validation: 400, stock: 409, locked: 409, not_found: 404 };

/**
 * POST /api/orders/IST-XXXX/update — customer edit while `pending`.
 * The RPC row-locks the order, re-prices at the LOCKED exchange rate and stamps customer_edited_at.
 * If the merchant already confirmed/shipped it, the RPC answers `locked` → 409 + fresh order.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = await routeCode(params);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return orderJson({ ok: false, code: "validation" }, 400);
  }
  const parsed = updateOrderSchema.safeParse(body);
  if (!parsed.success || !isValidOrderRef(code, parsed.data.token)) return orderJson({ ok: false, code: "validation" }, 400);
  const { token, ...input } = parsed.data;

  try {
    const result = await updatePendingOrder(code, token, input);

    if (!result.ok) {
      const status = STATUS[result.code] ?? 500;
      if (result.code === "locked") {
        const order = await getOrderByToken(code, token);
        const { contact } = await settingsAndContact(code);
        return orderJson({ ok: false, code: "locked", order, contact_url: contact }, status);
      }
      return orderJson({ ok: false, code: result.code, unavailable: result.unavailable }, status);
    }

    const order = await getOrderByToken(code, token);
    if (!order) return orderJson({ ok: false, code: "not_found" }, 404);
    const { settings, contact } = await settingsAndContact(code);

    const before = result.previous.items.map(toMessageLine);
    const after = result.items.map(toMessageLine);
    const changes = summarizeChanges(before, after);
    const p = result.previous;
    const deliveryChanged =
      p.customer_name !== order.customer_name || p.city !== order.city || p.address !== (order.address ?? "") || (p.notes ?? "") !== (order.notes ?? "");

    const hasSecondary = order.total_secondary != null && !!settings.secondary_currency;
    const whatsapp = settings.whatsapp_number
      ? whatsappHref(
          settings.whatsapp_number,
          buildUpdateOrderMessage({
            storeName: settings.store_name_ar,
            invoiceCode: order.invoice_code,
            customerName: order.customer_name,
            region: order.city,
            address: order.address ?? "",
            notes: order.notes,
            lines: after,
            baseCurrency: order.primary_currency,
            totalBase: Number(order.total_base),
            displayCurrency: hasSecondary ? settings.secondary_currency! : order.primary_currency,
            totalDisplay: Number(order.total_secondary ?? order.total_base),
            customerLocale: order.locale,
            trackingUrl: orderTrackingUrl(req, order.invoice_code, token),
            changes,
            deliveryChanged,
          }),
        )
      : null;

    return orderJson({ ok: true, order, changes, delivery_changed: deliveryChanged, whatsapp_url: whatsapp, contact_url: contact });
  } catch (err) {
    console.error(err);
    return orderJson({ ok: false, code: "server" }, 500);
  }
}
