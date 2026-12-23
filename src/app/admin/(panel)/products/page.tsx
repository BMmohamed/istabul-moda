import Link from "next/link";
import { ChevronDown, Plus, Search, SlidersHorizontal } from "lucide-react";
import { BulkTranslate } from "@/components/admin/BulkTranslate";
import { Pager } from "@/components/admin/Pager";
import { ProductsTable } from "@/components/admin/ProductsTable";
import { btnOutline, btnPrimary, inputCls } from "@/components/admin/styles";
import { pickLocale } from "@/i18n";
import { listAdminCategories, listAdminProducts, parseAdminProductQuery } from "@/lib/admin/data";
import { adminContext } from "@/lib/admin/t";
import { translationAvailable } from "@/lib/admin/translate";
import { requireAdmin } from "@/lib/supabase/auth-server";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const query = parseAdminProductQuery(await searchParams);
  const { sb } = await requireAdmin();
  const [{ at, locale }, result, categories] = await Promise.all([adminContext(), listAdminProducts(sb, query), listAdminCategories(sb)]);
  const catName = Object.fromEntries(categories.map((c) => [c.id, pickLocale(c.name_ar, c.name_en, locale)]));
  const params = { q: query.q, cat: query.cat, stock: query.stock, status: query.status, tr: query.tr };
  const filtersOn = !!(query.cat || query.stock || query.status || query.tr);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">
          {at.products.title} <span className="text-base font-semibold text-muted tabular-nums">({result.total})</span>
        </h1>
        <Link href="/admin/products/new" className={btnPrimary}>
          <Plus className="size-4" />
          {at.products.new}
        </Link>
      </div>

      <form method="get" className="space-y-2">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input name="q" defaultValue={query.q} placeholder={at.products.search} className={`${inputCls} ps-9`} />
          </div>
          <button type="submit" className={btnOutline}>
            {at.common.search}
          </button>
        </div>
        <details open={filtersOn} className="group border border-line bg-card">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-semibold">
            <SlidersHorizontal className="size-4 text-muted" />
            {at.products.filters}
            <ChevronDown className="ms-auto size-4 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid grid-cols-1 gap-2 border-t border-line p-3 sm:grid-cols-3">
            <select name="cat" defaultValue={query.cat ?? ""} className={inputCls} aria-label={at.products.category}>
              <option value="">
                {at.products.category}: {at.common.all}
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {catName[c.id]}
                </option>
              ))}
              <option value="none">{at.products.noCategory}</option>
            </select>
            <select name="stock" defaultValue={query.stock ?? ""} className={inputCls} aria-label={at.products.stock}>
              <option value="">
                {at.products.stock}: {at.common.all}
              </option>
              <option value="in">{at.products.inStock}</option>
              <option value="out">{at.products.outOfStock}</option>
            </select>
            <select name="status" defaultValue={query.status ?? ""} className={inputCls} aria-label={at.products.status}>
              <option value="">
                {at.products.status}: {at.common.all}
              </option>
              <option value="active">{at.common.active}</option>
              <option value="hidden">{at.common.hidden}</option>
            </select>
            <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-3">
              <label className="flex min-h-11 items-center gap-2 px-1 text-sm">
                <input type="checkbox" name="tr" value="missing" defaultChecked={!!query.tr} className="size-5 accent-[var(--color-ink)]" />
                {at.products.missingTr}
              </label>
              <div className="flex flex-wrap gap-2">
                <BulkTranslate available={translationAvailable()} />
                <button type="submit" className={btnPrimary}>
                  {at.common.search}
                </button>
              </div>
            </div>
          </div>
        </details>
      </form>

      <ProductsTable products={result.items} categoryNames={catName} />
      <Pager t={at} basePath="/admin/products" params={params} page={result.page} pages={result.pages} />
    </div>
  );
}
