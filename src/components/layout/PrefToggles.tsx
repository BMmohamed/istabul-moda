"use client";

import { usePrefs } from "@/components/providers/PrefsProvider";
import { availableCurrencies, currencyLabel } from "@/lib/currency";

/** Header language switch — shows the active language, underlined (per reference). */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { locale, setLocale, t, pending } = usePrefs();
  const next = locale === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      onClick={() => setLocale(next)}
      aria-label={`${t.lang.label}: ${t.lang.switchTo}`}
      title={t.lang.switchTo}
      disabled={pending}
      className={`relative grid h-10 min-w-10 place-items-center px-1 font-latin text-sm font-semibold tracking-wide text-white disabled:opacity-60 ${className}`}
    >
      <span className="border-b-2 border-accent pb-0.5">{t.lang.short}</span>
    </button>
  );
}

/** Segmented choice between store currencies (hidden when single-currency). */
export function CurrencyToggle({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const { currency, setCurrency, settings, locale, t } = usePrefs();
  const options = availableCurrencies(settings);
  if (options.length < 2) return null;
  const dark = tone === "dark";
  return (
    <div role="group" aria-label={t.currency.label} className="flex shrink-0 items-center text-xs font-semibold">
      {options.map((code, i) => {
        const active = code === currency;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setCurrency(code)}
            aria-pressed={active}
            className={`min-h-8 px-2.5 tabular-nums transition-colors ${i > 0 ? (dark ? "border-s border-white/20" : "border-s border-line") : ""} ${
              active ? (dark ? "text-white" : "text-ink") : dark ? "text-white/55 hover:text-white" : "text-muted hover:text-ink"
            }`}
          >
            <span className={active ? "border-b border-accent" : ""}>
              {code === "USD" ? "USD" : currencyLabel(code, locale)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function LanguageChoice() {
  const { locale, setLocale, t } = usePrefs();
  return (
    <div role="group" aria-label={t.lang.label} className="grid grid-cols-2 border border-line text-sm font-semibold">
      {(["ar", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLocale(l)}
          aria-pressed={locale === l}
          className={`min-h-11 ${locale === l ? "bg-ink text-white" : "bg-card text-ink hover:bg-mist"}`}
        >
          {l === "ar" ? "العربية" : "English"}
        </button>
      ))}
    </div>
  );
}
