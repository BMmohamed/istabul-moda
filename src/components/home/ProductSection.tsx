import Link from "next/link";
import { SearchX } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import type { Dict } from "@/i18n";
import { productQueryHref } from "@/lib/query-url";
import type { ProductPage, ProductQuery } from "@/types/store";

export function SectionHeader({ title, aside }: { title: string; aside?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 className="text-xl font-bold md:text-2xl">{title}</h2>
      {aside && <div className="shrink-0 text-xs text-muted">{aside}</div>}
    </div>
  );
}

export function ProductSection({
  t,
  title,
  page,
  query,
}: {
  t: Dict;
  title: string;
  page: ProductPage;
  query: ProductQuery;
}) {
  const shown = page.items.length;
  return (
    <section className="mx-auto max-w-7xl px-4 py-6 md:py-10" aria-labelledby="grid-title">
      <div id="grid-title">
        <SectionHeader title={title} aside={<span className="tabular-nums">{t.grid.count(page.total)}</span>} />
      </div>

      {shown === 0 ? (
        <div className="flex flex-col items-center gap-2 border border-line bg-card px-6 py-14 text-center">
          <SearchX className="size-9 text-muted" strokeWidth={1.5} />
          <p className="font-semibold">{t.grid.empty}</p>
          <p className="text-sm text-muted">{t.grid.emptyHint}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-x-4 lg:grid-cols-4">
          {page.items.map((p, i) => (
            <li key={p.id} className="min-w-0">
              <ProductCard product={p} priority={i < 4} />
            </li>
          ))}
        </ul>
      )}

      {page.total > 0 && (
        <div className="mt-8 flex flex-col items-center gap-3">
          <p className="text-xs tabular-nums text-muted">{t.grid.showing(shown, page.total)}</p>
          <div className="h-0.5 w-40 bg-line" aria-hidden>
            <div className="h-full bg-ink" style={{ width: `${Math.round((shown / page.total) * 100)}%` }} />
          </div>
          {page.hasMore && (
            <Link
              href={productQueryHref(query, { page: page.page + 1 })}
              scroll={false}
              className="mt-1 inline-flex min-h-11 items-center border border-ink px-8 text-sm font-semibold hover:bg-ink hover:text-white"
            >
              {t.grid.loadMore}
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
