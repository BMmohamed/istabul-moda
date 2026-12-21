"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { MAX_QTY } from "@/lib/pricing";
import type { ProductColor, ProductSize } from "@/types/store";

export function ColorSwatches({
  colors,
  selected,
  onSelect,
}: {
  colors: ProductColor[];
  selected: ProductColor | null;
  onSelect: (c: ProductColor) => void;
}) {
  const { t, pick } = usePrefs();
  if (colors.length === 0) return null;
  return (
    <div>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <p className="text-sm font-bold">{t.product.color}</p>
        {selected && <p className="text-sm text-accent">{pick(selected.name_ar, selected.name_en)}</p>}
      </div>
      <div role="radiogroup" aria-label={t.product.color} className="flex flex-wrap gap-1.5">
        {colors.map((c) => {
          const active = selected?.name_ar === c.name_ar;
          const name = pick(c.name_ar, c.name_en);
          return (
            <button
              key={c.name_ar}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={c.in_stock ? name : `${name} — ${t.product.soldOut}`}
              title={name}
              disabled={!c.in_stock}
              onClick={() => onSelect(c)}
              className="relative grid size-11 place-items-center disabled:cursor-not-allowed"
            >
              <span
                className={`block size-8 rounded-full border border-black/10 ${active ? "ring-2 ring-ink ring-offset-2" : ""} ${
                  c.in_stock ? "" : "opacity-35"
                }`}
                style={{ backgroundColor: c.hex }}
              />
              {!c.in_stock && <span aria-hidden className="absolute h-px w-9 rotate-45 bg-muted" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SizePills({
  sizes,
  selected,
  onSelect,
  invalid = false,
  onOpenGuide,
}: {
  sizes: ProductSize[];
  selected: ProductSize | null;
  onSelect: (s: ProductSize) => void;
  invalid?: boolean;
  onOpenGuide?: () => void;
}) {
  const { t, pick } = usePrefs();
  if (sizes.length === 0) return null;
  return (
    <div>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <p className="text-sm font-bold">{t.product.size}</p>
        <p className={`text-sm ${invalid ? "font-semibold text-red-700" : "text-muted"}`}>
          {selected ? t.product.selectedSize(pick(selected.label_ar, selected.label_en)) : t.product.chooseSize}
        </p>
      </div>
      <div role="radiogroup" aria-label={t.product.size} className="grid grid-cols-4 gap-2">
        {sizes.map((s) => {
          const active = selected?.label_ar === s.label_ar;
          const label = pick(s.label_ar, s.label_en);
          const detail = pick(s.detail_ar, s.detail_en);
          return (
            <button
              key={s.label_ar}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={!s.in_stock}
              onClick={() => onSelect(s)}
              aria-label={[label, detail, s.in_stock ? null : t.product.soldOut].filter(Boolean).join(" — ")}
              className={`flex min-h-12 flex-col items-center justify-center border px-1 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${
                sizes.length === 1 ? "col-span-2" : ""
              } ${
                active
                  ? "border-ink bg-ink text-white"
                  : s.in_stock
                    ? `bg-card text-ink hover:border-ink ${invalid ? "border-red-300" : "border-line"}`
                    : "border-line bg-mist text-muted/60"
              }`}
            >
              <span className={s.in_stock ? "" : "line-through"}>{label}</span>
              {!s.in_stock ? (
                <span className="text-[10px] font-normal">{t.product.soldOut}</span>
              ) : (
                detail && <span className={`text-[10px] font-normal tabular-nums ${active ? "text-white/75" : "text-muted"}`}>{detail}</span>
              )}
            </button>
          );
        })}
      </div>
      {onOpenGuide && (
        <button type="button" onClick={onOpenGuide} className="mt-2.5 min-h-9 text-sm font-semibold text-accent underline underline-offset-4">
          {t.product.sizeGuide}
        </button>
      )}
    </div>
  );
}

export function QuantityStepper({
  value,
  onChange,
  onRemove,
  size = "md",
}: {
  value: number;
  onChange: (n: number) => void;
  /** When given, the minus button turns into "remove" at quantity 1. */
  onRemove?: () => void;
  size?: "sm" | "md" | "auto";
}) {
  const { t } = usePrefs();
  const btn = size === "sm" ? "size-9" : size === "auto" ? "size-9 min-[360px]:size-11" : "size-11";
  const removeMode = onRemove && value <= 1;
  return (
    <div className="inline-flex shrink-0 items-center border border-line bg-card" role="group" aria-label={t.product.quantity}>
      <button
        type="button"
        onClick={() => (removeMode ? onRemove() : onChange(value - 1))}
        disabled={!onRemove && value <= 1}
        aria-label={removeMode ? t.cart.remove : t.product.decrease}
        className={`${btn} grid place-items-center text-ink hover:bg-mist disabled:opacity-40`}
      >
        {removeMode ? <Trash2 className="size-4 text-muted" /> : <Minus className="size-4" />}
      </button>
      <span className="min-w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= MAX_QTY}
        aria-label={t.product.increase}
        className={`${btn} grid place-items-center text-ink hover:bg-mist disabled:opacity-40`}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
