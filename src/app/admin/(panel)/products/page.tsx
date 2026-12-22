import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { BulkTranslate } from "@/components/admin/BulkTranslate";
import { Pager } from "@/components/admin/Pager";
import { ProductsTable } from "@/components/admin/ProductsTable";
import { btnPrimary, inputCls } from "@/components/admin/ui";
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">
          {at.products.title} <span className="text-base font-semibold text-muted tabular-nums">({result.total})</span>
        </h1>
        <div className="flex flex-wrap gap-2">
          <BulkTranslate available={translationAvailable()} />
          <Link href="/admin/products/new" className={btnPrimary}>
            <Plus className="size-4" />
            {at.products.new}
          </Link>
        </div>
      </div>

      <form method="get" className="grid grid-cols-1 gap-2 border border-line bg-card p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_auto]">
        <div className="relative min-w-0 sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={query.q} placeholder={at.products.search} className={`${inputCls} ps-9`} />
        </div>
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
        <label className="flex min-h-11 items-center gap-2 px-1 text-sm">
          <input type="checkbox" name="tr" value="missing" defaultChecked={!!query.tr} className="size-5 accent-[var(--color-ink)]" />
          {at.products.missingTr}
        </label>
        <button type="submit" className="min-h-11 border border-accent bg-ink px-4 text-sm font-semibold text-white">
          {at.common.search}
        </button>
      </form>

      <ProductsTable products={result.items} categoryNames={catName} />
      <Pager t={at} basePath="/admin/products" params={params} page={result.page} pages={result.pages} />
    </div>
  );
}
