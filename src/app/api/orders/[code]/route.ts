import type { NextRequest } from "next/server";
import { getOrderByToken, isValidOrderRef } from "@/lib/orders";
import { orderJson, routeCode, settingsAndContact } from "@/lib/order-response";

export const dynamic = "force-dynamic";

/** GET /api/orders/IST-XXXX?token=<uuid> — order details ONLY with the matching edit token. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = await routeCode(params);
  const token = req.nextUrl.searchParams.get("token");
  if (!isValidOrderRef(code, token)) return orderJson({ ok: false, code: "invalid" }, 404);

  try {
    const order = await getOrderByToken(code, token);
    if (!order) return orderJson({ ok: false, code: "invalid" }, 404);
    const { contact } = await settingsAndContact(order.invoice_code);
    return orderJson({ ok: true, order, contact_url: contact });
  } catch (err) {
    console.error(err);
    return orderJson({ ok: false, code: "server" }, 500);
  }
}
