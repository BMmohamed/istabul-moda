import Link from "next/link";
import { pickLocale, type Dict } from "@/i18n";
import { productQueryHref } from "@/lib/query-url";
import type { Category, Locale, ProductQuery } from "@/types/store";

export function CategoryStrip({
  t,
  locale,
  categories,
  query,
}: {
  t: Dict;
  locale: Locale;
  categories: Category[];
  query: ProductQuery;
}) {
  const tabs = [
    { key: "all", label: t.categories.all, href: productQueryHref(query, { cat: undefined }), active: !query.cat },
    ...categories.map((c) => ({
      key: c.slug,
      label: pickLocale(c.name_ar, c.name_en, locale),
      href: productQueryHref(query, { cat: c.slug }),
      active: query.cat === c.slug,
    })),
  ];
  return (
    <nav aria-label={t.nav.categories} className="border-b border-line bg-card">
      <ul className="no-scrollbar mx-auto flex max-w-7xl gap-6 overflow-x-auto px-4">
        {tabs.map((tab) => (
          <li key={tab.key} className="shrink-0">
            <Link
              href={tab.href}
              scroll={false}
              aria-current={tab.active ? "page" : undefined}
              className={`flex min-h-12 items-center border-b-2 text-sm whitespace-nowrap transition-colors ${
                tab.active ? "border-ink font-bold text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
