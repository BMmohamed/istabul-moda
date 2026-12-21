import "server-only";
import { NextResponse } from "next/server";
import { whatsappHref } from "@/lib/query-url";
import { getStoreSettings } from "@/lib/store-settings";
import type { StoreSettings } from "@/types/store";

export const orderJson = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });

/** «استفسار عن الطلب IST-XXXX» WhatsApp link, or null while the store number is unset. */
export function contactUrl(settings: StoreSettings, invoiceCode: string): string | null {
  return settings.whatsapp_number ? whatsappHref(settings.whatsapp_number, `استفسار عن الطلب ${invoiceCode}`) : null;
}

export async function settingsAndContact(invoiceCode: string) {
  const settings = await getStoreSettings();
  return { settings, contact: contactUrl(settings, invoiceCode) };
}

/** 429 answer while this device is waiting after too many failed attempts. */
export const limitedJson = (retryAfter: number) =>
  NextResponse.json(
    { ok: false, code: "rate_limited", retry_after: retryAfter },
    { status: 429, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "Retry-After": String(retryAfter) } },
  );

/** Parses `{ code }` route params into the canonical upper-case invoice code. */
export async function routeCode(params: Promise<{ code: string }>): Promise<string> {
  return decodeURIComponent((await params).code).toUpperCase();
}
