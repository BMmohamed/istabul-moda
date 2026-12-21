import type { CurrencyCode, Locale, StoreSettings } from "@/types/store";

export const CURRENCY_COOKIE = "im_currency";

const SYMBOLS: Record<CurrencyCode, { ar: string; en: string; prefix: boolean }> = {
  USD: { ar: "$", en: "$", prefix: true },
  SYP: { ar: "ل.س", en: "SYP", prefix: false },
  TRY: { ar: "₺", en: "₺", prefix: true },
};

export function currencyLabel(code: CurrencyCode, locale: Locale): string {
  return SYMBOLS[code][locale];
}

/**
 * Adaptive rounding for converted (secondary-currency) amounts.
 * MUST stay identical to the PostgreSQL `round_secondary()` used by order RPCs:
 *   rate >= 5000 → nearest 1,000
 *   rate >= 500  → nearest 100
 *   rate < 500   → nearest 10 (amounts >= 100) or exact integer
 */
export function roundSecondary(amountBase: number, rate: number): number {
  const value = amountBase * rate;
  if (rate >= 5000) return Math.round(value / 1000) * 1000;
  if (rate >= 500) return Math.round(value / 100) * 100;
  if (value >= 100) return Math.round(value / 10) * 10;
  return Math.round(value);
}

/** Amount (in base currency) → number in the display currency. */
export function convert(amountBase: number, display: CurrencyCode, settings: StoreSettings): number {
  if (display === settings.primary_currency || !settings.enable_dual_currency) return amountBase;
  return roundSecondary(amountBase, settings.exchange_rate);
}

const numberFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** Latin digits in both locales (matches reference: «$145» in Arabic UI). */
export function formatMoney(value: number, code: CurrencyCode, locale: Locale): string {
  const s = SYMBOLS[code];
  const n = numberFmt.format(value);
  const sym = s[locale];
  // Prefix symbols are wrapped in LTR isolates (U+2066…U+2069) so "$140" never
  // reorders to "140$" inside Arabic sentences. Suffix "ل.س" reads naturally in RTL.
  return s.prefix ? `\u2066${sym}${n}\u2069` : `${n} ${sym}`;
}

export function availableCurrencies(settings: StoreSettings): CurrencyCode[] {
  const list: CurrencyCode[] = [settings.primary_currency];
  if (settings.enable_dual_currency && settings.secondary_currency) list.push(settings.secondary_currency);
  return list;
}

export function isCurrencyAllowed(code: unknown, settings: StoreSettings): code is CurrencyCode {
  return typeof code === "string" && availableCurrencies(settings).includes(code as CurrencyCode);
}
