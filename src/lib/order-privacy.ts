import "server-only";
import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import type { PublicOrder } from "@/lib/orders";

/* ------------------------------------------------------------------ masking */

const STARS = "***";

/** «سارة الشامي» → «سارة ا***» · «Sara» → «Sa***». The first word stays recognisable. */
export function maskName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) {
    const [w] = words;
    const keep = Math.max(1, Math.ceil([...w].length / 2));
    return [...w].slice(0, keep).join("") + STARS;
  }
  return `${words[0]} ${[...words[1]][0]}${STARS}`;
}

/** «أبو رمانة · الشارع الرئيسي، بناء 4» → «أبو رمانة ***». Shows ~the first third (max 2 words). */
export function maskAddress(address: string): string {
  const words = address.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) return [...words[0]].slice(0, Math.min(3, Math.ceil([...words[0]].length / 2))).join("") + STARS;
  const keep = Math.min(2, Math.max(1, Math.floor(words.length / 3)));
  return `${words.slice(0, keep).join(" ")} ${STARS}`;
}

/**
 * What the tracking page is allowed to see: name and street address partly hidden.
 * The full values never leave the server (the merchant still gets them on WhatsApp
 * and in /admin). City/region stays visible — it is needed to follow the delivery.
 */
export function maskOrder(order: PublicOrder): PublicOrder {
  return {
    ...order,
    customer_name: maskName(order.customer_name),
    address: order.address ? maskAddress(order.address) : order.address,
  };
}

/* ------------------------------------------------------------ attempt limit */

/** Device key = SHA-256 of the client IP (raw IPs are never stored). */
export function clientKey(req: NextRequest): string {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown";
  return createHash("sha256").update(`istanbul-moda:order:${ip}`).digest("hex");
}

/** Seconds this device must still wait (0 = allowed). Fails open if the DB check errors. */
export async function rateWait(key: string): Promise<number> {
  const { data, error } = await supabaseServer().rpc("order_rate_wait", { p_key: key });
  if (error) {
    console.error("order_rate_wait", error.message);
    return 0;
  }
  return Number(data) || 0;
}

/** Records a failed attempt (wrong / missing token); returns the wait now in force. */
export async function rateFail(key: string): Promise<number> {
  const { data, error } = await supabaseServer().rpc("order_rate_fail", { p_key: key });
  if (error) {
    console.error("order_rate_fail", error.message);
    return 0;
  }
  return Number(data) || 0;
}
