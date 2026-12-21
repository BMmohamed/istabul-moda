/**
 * The customer's own order links (invoice code → edit token) kept in localStorage,
 * so /order/IST-XXXX still opens on this device if the token is missing from the URL.
 */
const KEY = "im_orders_v1";

type Store = Record<string, string>;

function read(): Store {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Store) : {};
  } catch {
    return {};
  }
}

export function rememberOrder(code: string, token: string) {
  try {
    const all = read();
    delete all[code.toUpperCase()]; // re-insert so the most recently opened order is last
    all[code.toUpperCase()] = token;
    // keep the 20 most recent
    const entries = Object.entries(all).slice(-20);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* storage unavailable (private mode) — the WhatsApp link still carries the token */
  }
}

export function recallOrderToken(code: string): string | null {
  return read()[code.toUpperCase()] ?? null;
}

/** This device's orders, most recent first. */
export function listRecentOrders(): { code: string; href: string }[] {
  return Object.entries(read())
    .reverse()
    .map(([code, token]) => ({ code, href: `/order/${encodeURIComponent(code)}?token=${encodeURIComponent(token)}` }));
}
