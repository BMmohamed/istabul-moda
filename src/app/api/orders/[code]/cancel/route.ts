import type { NextRequest } from "next/server";
import { cancelPendingOrder, getOrderByToken, isValidOrderRef } from "@/lib/orders";
import { clientKey, maskOrder, rateFail, rateWait } from "@/lib/order-privacy";
import { limitedJson, orderJson, routeCode, settingsAndContact } from "@/lib/order-response";
import { whatsappHref } from "@/lib/query-url";
import { cancelOrderSchema } from "@/lib/schemas/order";
import { buildCancelOrderMessage } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/** POST /api/orders/IST-XXXX/cancel — customer cancels a `pending` order (409 if already locked). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = await routeCode(params);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return orderJson({ ok: false, code: "validation" }, 400);
  }
  const parsed = cancelOrderSchema.safeParse(body);
  if (!parsed.success || !isValidOrderRef(code, parsed.data.token)) return orderJson({ ok: false, code: "validation" }, 400);
  const { token } = parsed.data;

  const key = clientKey(req);

  try {
    const wait = await rateWait(key);
    if (wait > 0) return limitedJson(wait);

    const result = await cancelPendingOrder(code, token);
    if (!result.ok && result.code === "not_found") {
      await rateFail(key);
    }
    const order = await getOrderByToken(code, token);
    const { settings, contact } = await settingsAndContact(code);

    if (!result.ok) {
      const status = result.code === "locked" ? 409 : result.code === "not_found" ? 404 : 500;
      return orderJson({ ok: false, code: result.code, order: order && maskOrder(order), contact_url: contact }, status);
    }

    const whatsapp =
      settings.whatsapp_number && order
        ? whatsappHref(
            settings.whatsapp_number,
            buildCancelOrderMessage({
              invoiceCode: order.invoice_code,
              customerName: order.customer_name,
              totalBase: Number(order.total_base),
              baseCurrency: order.primary_currency,
            }),
          )
        : null;

    return orderJson({ ok: true, order: order && maskOrder(order), whatsapp_url: whatsapp, contact_url: contact });
  } catch (err) {
    console.error(err);
    return orderJson({ ok: false, code: "server" }, 500);
  }
}
