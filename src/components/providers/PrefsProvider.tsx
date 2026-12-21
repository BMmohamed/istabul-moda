"use client";

import { createContext, useCallback, useContext, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LOCALE_COOKIE, dirOf, getDict, pickLocale, type Dict } from "@/i18n";
import { CURRENCY_COOKIE, convert, formatMoney } from "@/lib/currency";
import type { CurrencyCode, Dir, Locale, StoreSettings } from "@/types/store";

interface PrefsValue {
  locale: Locale;
  dir: Dir;
  t: Dict;
  currency: CurrencyCode;
  settings: StoreSettings;
  pending: boolean;
  setLocale: (locale: Locale) => void;
  setCurrency: (currency: CurrencyCode) => void;
  /** Bilingual DB-field fallback bound to the current locale. */
  pick: (ar: string | null | undefined, en: string | null | undefined) => string;
  /** Formats a base-currency amount in the selected display currency. */
  money: (amountBase: number) => string;
}

const PrefsContext = createContext<PrefsValue | null>(null);

const ONE_YEAR = 60 * 60 * 24 * 365;

function persist(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  try {
    localStorage.setItem(name, value);
  } catch {
    // private mode — cookie alone is enough
  }
}

export function PrefsProvider({
  initialLocale,
  initialCurrency,
  settings,
  children,
}: {
  initialLocale: Locale;
  initialCurrency: CurrencyCode;
  settings: StoreSettings;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [currency, setCurrencyState] = useState<CurrencyCode>(initialCurrency);
  const [pending, startTransition] = useTransition();

  const setLocale = useCallback(
    (next: Locale) => {
      persist(LOCALE_COOKIE, next);
      document.documentElement.lang = next;
      document.documentElement.dir = dirOf(next);
      setLocaleState(next);
      // Re-render server components (titles, catalog text) in the new language.
      startTransition(() => router.refresh());
    },
    [router],
  );

  const setCurrency = useCallback((next: CurrencyCode) => {
    persist(CURRENCY_COOKIE, next);
    setCurrencyState(next);
  }, []);

  const value = useMemo<PrefsValue>(
    () => ({
      locale,
      dir: dirOf(locale),
      t: getDict(locale),
      currency,
      settings,
      pending,
      setLocale,
      setCurrency,
      pick: (ar, en) => pickLocale(ar, en, locale),
      money: (amountBase) => formatMoney(convert(amountBase, currency, settings), currency, locale),
    }),
    [locale, currency, settings, pending, setLocale, setCurrency],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): PrefsValue {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePrefs must be used inside <PrefsProvider>");
  return ctx;
}
