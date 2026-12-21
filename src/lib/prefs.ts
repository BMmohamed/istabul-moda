import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, dirOf, getDict, isLocale } from "@/i18n";
import { CURRENCY_COOKIE, isCurrencyAllowed } from "@/lib/currency";
import { getStoreSettings } from "@/lib/store-settings";
import type { CurrencyCode, Locale } from "@/types/store";

/** Reads the visitor's locale/currency from cookies (SSR-safe, no direction flash). */
export async function getPrefs() {
  const jar = await cookies();
  const settings = await getStoreSettings();
  const rawLocale = jar.get(LOCALE_COOKIE)?.value;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const rawCurrency = jar.get(CURRENCY_COOKIE)?.value;
  const currency: CurrencyCode = isCurrencyAllowed(rawCurrency, settings) ? rawCurrency : settings.default_currency;
  return { locale, dir: dirOf(locale), currency, t: getDict(locale), settings };
}
