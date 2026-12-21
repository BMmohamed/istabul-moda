import type { NextRequest } from "next/server";

/** Public origin for links in WhatsApp messages: NEXT_PUBLIC_SITE_URL, else the request origin. */
export function siteOrigin(req: NextRequest): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  return env || req.nextUrl.origin;
}

/** `/order/IST-XXXX?token=<uuid>` — the token is required to see or edit the order. */
export function orderTrackingUrl(req: NextRequest, invoiceCode: string, editToken: string): string {
  return `${siteOrigin(req)}/order/${encodeURIComponent(invoiceCode)}?token=${encodeURIComponent(editToken)}`;
}
