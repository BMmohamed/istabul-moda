import type { NextRequest } from "next/server";
import { getOrderByToken, isValidOrderRef } from "@/lib/orders";
import { clientKey, maskOrder, rateFail, rateWait } from "@/lib/order-privacy";
import { limitedJson, orderJson, routeCode, settingsAndContact } from "@/lib/order-response";

export const dynamic = "force-dynamic";

/**
 * GET /api/orders/IST-XXXX?token=<uuid> — order details ONLY with the matching edit token.
 * Name and street address come back partly hidden. 10 failed attempts from one device
 * within 5 minutes → 429 for 5 minutes.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = await routeCode(params);
  const token = req.nextUrl.searchParams.get("token");
  const key = clientKey(req);

  try {
    const wait = await rateWait(key);
    if (wait > 0) return limitedJson(wait);

    const order = isValidOrderRef(code, token) ? await getOrderByToken(code, token) : null;
    if (!order) {
      await rateFail(key); // the 10th failure still gets its answer; the wait starts with the 11th
      return orderJson({ ok: false, code: "invalid" }, 404);
    }
    const { contact } = await settingsAndContact(order.invoice_code);
    return orderJson({ ok: true, order: maskOrder(order), contact_url: contact });
  } catch (err) {
    console.error(err);
    return orderJson({ ok: false, code: "server" }, 500);
  }
}
