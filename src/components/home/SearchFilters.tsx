"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Search, X } from "lucide-react";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { hasActiveFilters, productQueryHref } from "@/lib/query-url";
import type { ProductQuery, SortKey } from "@/types/store";

const DEBOUNCE_MS = 300;

const selectCls =
  "min-h-11 w-full min-w-0 appearance-none border border-line bg-card pe-8 ps-3 text-sm text-ink focus:border-accent";

function SelectBox({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="relative block min-w-0 sm:min-w-40">
      <span className="sr-only">{label}</span>
      {children}
      <ChevronDown className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
    </label>
  );
}

/** URL-synced search + filters. Navigation runs in a transition so the grid never flashes. */
export function SearchFilters({ query, sizes }: { query: ProductQuery; sizes: string[] }) {
  const { t } = usePrefs();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(query.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPushed = useRef(query.q ?? "");

  // Keep the input in sync when the URL changes elsewhere (reset, back button).
  useEffect(() => {
    if ((query.q ?? "") !== lastPushed.current) {
      lastPushed.current = query.q ?? "";
      setText(query.q ?? "");
    }
  }, [query.q]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const go = (patch: Partial<ProductQuery>) => {
    startTransition(() => router.replace(productQueryHref(query, patch), { scroll: false }));
  };

  const onText = (value: string) => {
    setText(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const q = value.trim() || undefined;
      lastPushed.current = q ?? "";
      go({ q });
    }, DEBOUNCE_MS);
  };

  const clearText = () => {
    if (timer.current) clearTimeout(timer.current);
    setText("");
    lastPushed.current = "";
    go({ q: undefined });
  };

  return (
    <div className="relative border-b border-line bg-surface">
      <div className="mx-auto grid max-w-7xl gap-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-3">
        <label className="relative block">
          <span className="sr-only">{t.nav.search}</span>
          <Search className="pointer-events-none absolute start-3 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
          <input
            id="site-search"
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            value={text}
            onChange={(e) => onText(e.target.value)}
            placeholder={t.search.placeholder}
            className="min-h-11 w-full border border-line bg-card pe-10 ps-10 text-sm placeholder:text-muted/80 focus:border-accent [&::-webkit-search-cancel-button]:hidden"
          />
          {text && (
            <button
              type="button"
              onClick={clearText}
              aria-label={t.search.clear}
              className="absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center text-muted hover:text-ink"
            >
              <X className="size-4" />
            </button>
          )}
        </label>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <SelectBox label={t.search.size}>
            <select value={query.size ?? ""} onChange={(e) => go({ size: e.target.value || undefined })} className={selectCls}>
              <option value="">{t.search.anySize}</option>
              {sizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </SelectBox>
          <SelectBox label={t.search.sort}>
            <select value={query.sort} onChange={(e) => go({ sort: e.target.value as SortKey })} className={selectCls}>
              <option value="new">{t.search.sortNew}</option>
              <option value="price_asc">{t.search.sortPriceAsc}</option>
              <option value="price_desc">{t.search.sortPriceDesc}</option>
            </select>
          </SelectBox>
          <button
            type="button"
            aria-pressed={query.inStock}
            onClick={() => go({ inStock: !query.inStock })}
            className={`min-h-11 border px-3 text-sm whitespace-nowrap transition-colors ${
              query.inStock ? "border-ink bg-ink text-white" : "border-line bg-card text-ink hover:border-ink"
            }`}
          >
            {t.search.inStock}
          </button>
          {hasActiveFilters(query) && (
            <button
              type="button"
              onClick={() => {
                setText("");
                lastPushed.current = "";
                startTransition(() => router.replace(productQueryHref({ sort: "new", inStock: false, page: 1, cat: query.cat }), { scroll: false }));
              }}
              className="min-h-11 px-2 text-sm font-semibold text-accent underline-offset-4 hover:underline"
            >
              {t.search.reset}
            </button>
          )}
        </div>
      </div>
      {/* thin progress bar while results load */}
      <div
        aria-hidden
        className={`absolute inset-x-0 bottom-0 h-0.5 ltr:origin-left rtl:origin-right bg-accent transition-all duration-500 ${
          pending ? "scale-x-75 opacity-100" : "scale-x-0 opacity-0"
        }`}
      />
    </div>
  );
}
