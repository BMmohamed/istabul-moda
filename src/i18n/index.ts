import type { Dir, Locale } from "@/types/store";
import { ar } from "./ar";
import { en } from "./en";

export type Dict = typeof ar;

export const LOCALES: readonly Locale[] = ["ar", "en"] as const;
export const DEFAULT_LOCALE: Locale = "ar";
export const LOCALE_COOKIE = "im_locale";

export function isLocale(value: unknown): value is Locale {
  return value === "ar" || value === "en";
}

export function dirOf(locale: Locale): Dir {
  return locale === "ar" ? "rtl" : "ltr";
}

export function getDict(locale: Locale): Dict {
  return locale === "en" ? en : ar;
}

/**
 * Bilingual DB-field fallback: English mode shows `en` when it has content,
 * otherwise the Arabic value — untranslated items are never blank.
 */
export function pickLocale(
  arValue: string | null | undefined,
  enValue: string | null | undefined,
  locale: Locale,
): string {
  if (locale === "en") {
    const v = enValue?.trim();
    if (v) return v;
  }
  return arValue ?? "";
}
