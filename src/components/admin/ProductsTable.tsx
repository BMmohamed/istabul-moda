"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, Languages, Pencil, Trash2 } from "lucide-react";
import { deleteProduct, duplicateProduct, quickUpdateProduct } from "@/app/admin/actions";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { currencyLabel } from "@/lib/currency";
import type { AdminProductRow } from "@/lib/admin/data";
import { StatusPill, btnIcon, inputCls, useAdminT } from "./ui";

export function ProductsTable({ products, categoryNames }: { products: AdminProductRow[]; categoryNames: Record<string, string> }) {
  const t = useAdminT();
  if (!products.length) return <p className="border border-line bg-card p-6 text-center text-sm text-muted">{t.products.empty}</p>;
  return (
    <ul className="divide-y divide-line border border-line bg-card">
      {products.map((p) => (
        <Row key={p.id} p={p} category={p.category_id ? categoryNames[p.category_id] : undefined} />
      ))}
    </ul>
  );
}

function Row({ p, category }: { p: AdminProductRow; category?: string }) {
  const t = useAdminT();
  const { pick, settings, locale } = usePrefs();
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [price, setPrice] = useState(String(p.base_price));
  const [inStock, setInStock] = useState(p.in_stock);
  const [active, setActive] = useState(p.is_active);
  const untranslated = !p.name_en?.trim() || (!!p.subtitle_ar?.trim() && !p.subtitle_en?.trim());

  const patch = (data: { in_stock?: boolean; is_active?: boolean; base_price?: number }, okMsg: string, rollback: () => void) =>
    start(async () => {
      const res = await quickUpdateProduct(p.id, data);
      if (res.ok) toast(okMsg);
      else {
        rollback();
        toast(t.common.error);
      }
    });

  const savePrice = () => {
    const n = Number(price);
    if (!Number.isFinite(n) || n < 0) return setPrice(String(p.base_price));
    if (n === p.base_price) return;
    patch({ base_price: n }, t.products.priceSaved, () => setPrice(String(p.base_price)));
  };

  return (
    <li className={`grid grid-cols-[48px_minmax(0,1fr)] gap-3 p-3 md:grid-cols-[48px_minmax(0,1fr)_auto_auto_auto] md:items-center md:px-4 ${pending ? "opacity-70" : ""}`}>
      {p.images[0] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.images[0]} alt="" width={48} height={60} loading="lazy" className="h-[60px] w-12 bg-product object-cover" />
      ) : (
        <span className="h-[60px] w-12 bg-product" />
      )}
      <div className="min-w-0">
        <Link href={`/admin/products/${p.id}`} className="block truncate font-semibold hover:text-accent">
          {pick(p.name_ar, p.name_en)}
        </Link>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          {p.sku && (
            <span className="font-latin tabular-nums" dir="ltr">
              {p.sku}
            </span>
          )}
          {category && <span>{category}</span>}
          <span>{t.products.variants(p.colors_count, p.sizes_count)}</span>
          {!active && <StatusPill tone="muted">{t.common.hidden}</StatusPill>}
          {untranslated && (
            <StatusPill tone="blue">
              <Languages className="size-3" />
              {t.products.missingTr}
            </StatusPill>
          )}
        </p>
      </div>

      <div className="col-span-2 flex items-center gap-2 md:col-span-1">
        <label className="relative">
          <span className="sr-only">{t.products.price}</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            onBlur={savePrice}
            onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
            className={`${inputCls} w-28 pe-10 tabular-nums`}
          />
          <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs text-muted">
            {currencyLabel(settings.primary_currency, locale)}
          </span>
        </label>
        <button
          type="button"
          aria-pressed={inStock}
          onClick={() => {
            const next = !inStock;
            setInStock(next);
            patch({ in_stock: next }, t.products.stockSaved, () => setInStock(!next));
          }}
          className={`min-h-11 min-w-24 border px-3 text-xs font-semibold ${inStock ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"}`}
        >
          {inStock ? t.products.inStock : t.products.outOfStock}
        </button>
        <button
          type="button"
          aria-pressed={active}
          onClick={() => {
            const next = !active;
            setActive(next);
            patch({ is_active: next }, t.common.saved, () => setActive(!next));
          }}
          className={`min-h-11 min-w-20 border px-3 text-xs font-semibold ${active ? "border-line bg-card text-ink" : "border-line bg-mist text-muted"}`}
        >
          {active ? t.common.active : t.common.hidden}
        </button>
      </div>

      <div className="col-span-2 flex items-center justify-end gap-1 md:col-span-2">
        <Link href={`/admin/products/${p.id}`} className={btnIcon} aria-label={t.common.edit} title={t.common.edit}>
          <Pencil className="size-4" />
        </Link>
        <button
          type="button"
          className={btnIcon}
          aria-label={t.products.duplicate}
          title={t.products.duplicate}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await duplicateProduct(p.id);
              if (res.ok) {
                toast(t.products.duplicated);
                router.push(`/admin/products/${res.id}`);
              } else toast(t.common.error);
            })
          }
        >
          <Copy className="size-4" />
        </button>
        {active && (
          <a href={`/product/${p.slug}`} target="_blank" rel="noreferrer" className={btnIcon} aria-label={t.common.view} title={t.common.view}>
            <ExternalLink className="size-4" />
          </a>
        )}
        <button
          type="button"
          className={`${btnIcon} text-red-700`}
          aria-label={t.common.delete}
          title={t.common.delete}
          disabled={pending}
          onClick={() => {
            if (!window.confirm(t.common.confirmDelete)) return;
            start(async () => {
              const res = await deleteProduct(p.id);
              toast(res.ok ? t.products.deleted : t.common.error);
              if (res.ok) router.refresh();
            });
          }}
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </li>
  );
}
