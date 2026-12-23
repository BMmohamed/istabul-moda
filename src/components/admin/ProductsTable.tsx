"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, Eye, EyeOff, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { deleteProduct, duplicateProduct, quickUpdateProduct } from "@/app/admin/actions";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { currencyLabel, formatMoney } from "@/lib/currency";
import type { AdminProductRow } from "@/lib/admin/data";
import { StatusPill, StockButton, btnIcon, inputCls, useAdminT } from "./ui";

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
  const { pick } = usePrefs();
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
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

  const toggleActive = () => {
    const next = !active;
    setActive(next);
    patch({ is_active: next }, t.common.saved, () => setActive(!next));
  };
  const duplicate = () =>
    start(async () => {
      const res = await duplicateProduct(p.id);
      if (res.ok) {
        toast(t.products.duplicated);
        router.push(`/admin/products/${res.id}`);
      } else toast(t.common.error);
    });
  const remove = () => {
    if (!window.confirm(t.common.confirmDelete)) return;
    start(async () => {
      const res = await deleteProduct(p.id);
      toast(res.ok ? t.products.deleted : t.common.error);
      if (res.ok) router.refresh();
    });
  };

  return (
    <li className={`flex items-center gap-3 p-3 md:px-4 ${pending ? "opacity-70" : ""}`}>
      <Link href={`/admin/products/${p.id}`} tabIndex={-1} aria-hidden className="shrink-0">
        {p.images[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.images[0]} alt="" width={56} height={70} loading="lazy" className={`h-[70px] w-14 bg-product object-cover ${active ? "" : "opacity-50"}`} />
        ) : (
          <span className="block h-[70px] w-14 bg-product" />
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-1 md:flex-row md:items-center md:gap-4">
        <div className="min-w-0 md:flex-1">
          <Link href={`/admin/products/${p.id}`} className="block truncate font-semibold hover:text-accent">
            {pick(p.name_ar, p.name_en)}
          </Link>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            {category && <span>{category}</span>}
            {!active && <StatusPill tone="muted">{t.common.hidden}</StatusPill>}
            {untranslated && <StatusPill tone="blue">{t.products.missingTr}</StatusPill>}
          </p>
        </div>
        <div className="flex items-center justify-between gap-2 md:justify-end">
          <PriceCell price={p.base_price} oldPrice={p.compare_at_price ?? null} onSave={(n, rollback) => patch({ base_price: n }, t.products.priceSaved, rollback)} />
          <StockButton
            inStock={inStock}
            onChange={(next) => {
              setInStock(next);
              patch({ in_stock: next }, t.products.stockSaved, () => setInStock(!next));
            }}
          />
        </div>
      </div>

      <RowMenu disabled={pending}>
        <Link role="menuitem" href={`/admin/products/${p.id}`} className={menuItem}>
          <Pencil className="size-4" />
          {t.common.edit}
        </Link>
        {active && (
          <a role="menuitem" href={`/product/${p.slug}`} target="_blank" rel="noreferrer" className={menuItem}>
            <ExternalLink className="size-4" />
            {t.editor.preview}
          </a>
        )}
        <button role="menuitem" type="button" onClick={toggleActive} className={menuItem}>
          {active ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          {active ? t.products.hide : t.products.show}
        </button>
        <button role="menuitem" type="button" onClick={duplicate} className={menuItem}>
          <Copy className="size-4" />
          {t.products.duplicate}
        </button>
        <button role="menuitem" type="button" onClick={remove} className={`${menuItem} border-t border-line text-red-700`}>
          <Trash2 className="size-4" />
          {t.common.delete}
        </button>
      </RowMenu>
    </li>
  );
}

/** Price as text; tap to edit, Enter/blur saves, Escape cancels. */
function PriceCell({ price, oldPrice, onSave }: { price: number; oldPrice: number | null; onSave: (n: number, rollback: () => void) => void }) {
  const t = useAdminT();
  const { settings, locale } = usePrefs();
  const [shown, setShown] = useState(price);
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const n = Number(draft);
    setDraft(null);
    if (draft.trim() === "" || !Number.isFinite(n) || n < 0 || n === shown) return;
    const before = shown;
    setShown(n);
    onSave(n, () => setShown(before));
  };

  if (draft === null)
    return (
      <button
        type="button"
        onClick={() => setDraft(String(shown))}
        title={t.products.editPrice}
        aria-label={`${t.products.editPrice}: ${formatMoney(shown, settings.primary_currency, locale)}`}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold tabular-nums hover:text-accent md:px-2"
      >
        {formatMoney(shown, settings.primary_currency, locale)}
        {oldPrice != null && oldPrice > shown && <s className="text-xs font-normal text-muted">{formatMoney(oldPrice, settings.primary_currency, locale)}</s>}
        <Pencil className="size-3 text-muted" />
      </button>
    );

  return (
    <label className="relative">
      <span className="sr-only">{t.products.price}</span>
      <input
        autoFocus
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        value={draft}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setDraft(null);
        }}
        className={`${inputCls} w-28 pe-10 tabular-nums`}
      />
      <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs text-muted">{currencyLabel(settings.primary_currency, locale)}</span>
    </label>
  );
}

const menuItem = "flex min-h-11 w-full items-center gap-3 px-4 text-start text-sm font-semibold hover:bg-mist";

/** «⋯» menu. Opens upward in the lower half of the screen so the bottom bar never covers it. */
function RowMenu({ disabled, children }: { disabled: boolean; children: React.ReactNode }) {
  const t = useAdminT();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      box.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={!!open}
        aria-label={t.common.actions}
        onClick={(e) => {
          const { bottom } = e.currentTarget.getBoundingClientRect();
          setOpen(open ? null : bottom > window.innerHeight / 2 ? "up" : "down");
        }}
        className={btnIcon}
      >
        <MoreHorizontal className="size-5" />
      </button>
      {open && (
        <div
          role="menu"
          onClick={() => setOpen(null)}
          className={`absolute end-0 z-30 w-56 border border-line bg-card shadow-float ${open === "up" ? "bottom-full mb-1" : "top-full mt-1"}`}
        >
          {children}
        </div>
      )}
    </div>
  );
}
