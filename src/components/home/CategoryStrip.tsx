import Image from "next/image";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { pickLocale, type Dict } from "@/i18n";
import { productQueryHref } from "@/lib/query-url";
import type { Category, Locale, ProductQuery } from "@/types/store";

/** Horizontally scrollable category photo cards. */
export function CategoryStrip({
  t,
  locale,
  categories,
  covers,
  query,
}: {
  t: Dict;
  locale: Locale;
  categories: Category[];
  covers: Record<string, string | null>;
  query: ProductQuery;
}) {
  const cards = [
    { key: "all", label: t.categories.all, img: undefined, href: productQueryHref(query, { cat: undefined }), active: !query.cat },
    ...categories.filter((c) => c.slug in covers).map((c) => ({
      key: c.slug,
      label: pickLocale(c.name_ar, c.name_en, locale),
      img: covers[c.slug],
      href: productQueryHref(query, { cat: c.slug }),
      active: query.cat === c.slug,
    })),
  ];
  return (
    <nav aria-label={t.nav.categories} className="border-b border-line bg-card">
      {/* `safe` centering falls back to start alignment once the cards overflow, so none get cut off */}
      <ul className="no-scrollbar mx-auto flex max-w-7xl scroll-px-4 snap-x gap-3 overflow-x-auto px-4 py-3 md:justify-center-safe md:py-5">
        {cards.map((card) => (
          <li key={card.key} className="w-26 shrink-0 snap-start md:w-36">
            <Link
              href={card.href}
              scroll={false}
              aria-current={card.active ? "page" : undefined}
              className={`group relative block aspect-[3/4] overflow-hidden ${card.key === "all" ? "bg-ink" : "bg-product"}`}
            >
              {card.img && (
                <Image
                  src={card.img}
                  alt=""
                  fill
                  sizes="(min-width: 768px) 144px, 104px"
                  className="z-0 object-cover transition-transform duration-500 group-hover:scale-105"
                />
              )}
              {card.key === "all" ? (
                <LayoutGrid className="absolute inset-0 z-10 m-auto size-8 text-accent-sky" strokeWidth={1.5} aria-hidden />
              ) : (
                <span className="absolute inset-0 z-0 bg-linear-to-t from-ink/85 via-ink/20 to-transparent" />
              )}
              <span className="absolute inset-x-1.5 bottom-2 z-10 text-center text-xs leading-snug font-bold text-white md:text-sm">
                {card.label}
              </span>
              {card.active && <span className="absolute inset-0 z-20 border-[3px] border-accent" />}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
