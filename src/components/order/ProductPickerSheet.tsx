"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, PackagePlus, Search } from "lucide-react";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { ColorSwatches, QuantityStepper, SizePills } from "@/components/product/VariantPicker";
import { Sheet } from "@/components/ui/Sheet";
import { cartKey, defaultColor, defaultSize, unitPriceFor } from "@/lib/pricing";
import type { ProductCardData, ProductColor, ProductPage, ProductSize } from "@/types/store";

/** A line of the order being edited (prices are display-only; the server re-prices). */
export interface DraftLine {
  key: string;
  product_id: string;
  slug: string;
  name_ar: string;
  name_en: string | null;
  image: string | null;
  color_name_ar: string | null;
  color_name_en: string | null;
  size_label_ar: string | null;
  size_label_en: string | null;
  quantity: number;
  unit_price: number;
}

export function ProductPickerSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (line: DraftLine) => void }) {
  const { t, pick, money } = usePrefs();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<ProductCardData[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<ProductCardData | null>(null);
  const reqId = useRef(0);

  // Live search, debounced 300 ms; in-stock only, server-paginated (first page).
  useEffect(() => {
    if (!open) return;
    const id = ++reqId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ inStock: "1" });
        if (q.trim()) params.set("q", q.trim());
        const res = await fetch(`/api/products?${params}`, { cache: "no-store" });
        const page = (await res.json()) as ProductPage;
        if (id === reqId.current) setResults(page.items);
      } catch {
        if (id === reqId.current) setResults([]);
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [q, open]);

  const close = () => {
    onClose();
    setTimeout(() => setSelected(null), 300);
  };

  return (
    <Sheet open={open} onClose={close} side="responsive" title={t.order.pickerTitle} icon={<PackagePlus className="size-5 text-accent" />}>
      {selected ? (
        <PickerDetail
          key={selected.id}
          product={selected}
          onBack={() => setSelected(null)}
          onAdd={(line) => {
            onAdd(line);
            close();
          }}
        />
      ) : (
        <div className="px-4 py-4">
          <label className="flex min-h-11 items-center gap-2 border border-line bg-card px-3 focus-within:border-ink">
            <Search className="size-4 shrink-0 text-muted" />
            <span className="sr-only">{t.order.pickerSearch}</span>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.order.pickerSearch}
              dir="auto"
              className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
            />
          </label>

          <ul className="mt-3 grid grid-cols-1 gap-2" aria-busy={loading}>
            {results === null &&
              Array.from({ length: 3 }, (_, i) => <li key={i} className="h-[76px] animate-pulse bg-mist" />)}
            {results?.length === 0 && <li className="py-8 text-center text-sm text-muted">{t.order.pickerEmpty}</li>}
            {results?.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelected(p)}
                  className="flex w-full items-center gap-3 border border-line bg-surface p-2 text-start hover:border-ink"
                >
                  <span className="relative h-15 w-12 shrink-0 overflow-hidden bg-product">
                    {p.images[0] && <Image src={p.images[0]} alt="" fill sizes="48px" className="object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{pick(p.name_ar, p.name_en)}</span>
                    <span className="block text-sm text-muted tabular-nums">{money(p.base_price)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}

function PickerDetail({ product, onBack, onAdd }: { product: ProductCardData; onBack: () => void; onAdd: (l: DraftLine) => void }) {
  const { t, pick, money } = usePrefs();
  const [color, setColor] = useState<ProductColor | null>(() => defaultColor(product.colors));
  const [size, setSize] = useState<ProductSize | null>(() => defaultSize(product.sizes));
  const [qty, setQty] = useState(1);
  const [invalid, setInvalid] = useState(false);

  const unit = unitPriceFor(product.base_price, size);
  const image = product.images[color?.image_index ?? 0] ?? product.images[0] ?? null;

  const add = () => {
    if (product.sizes.length > 0 && !size) {
      setInvalid(true);
      return;
    }
    onAdd({
      key: cartKey(product.id, color?.name_ar, size?.label_ar),
      product_id: product.id,
      slug: product.slug,
      name_ar: product.name_ar,
      name_en: product.name_en ?? null,
      image,
      color_name_ar: color?.name_ar ?? null,
      color_name_en: color?.name_en ?? null,
      size_label_ar: size?.label_ar ?? null,
      size_label_en: size?.label_en ?? null,
      quantity: qty,
      unit_price: unit,
    });
  };

  return (
    <div className="space-y-5 px-4 py-4">
      <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted">
        <ArrowRight className="size-4 ltr:rotate-180" />
        {t.order.pickerBack}
      </button>
      <div className="flex items-center gap-3">
        <div className="relative h-[100px] w-20 shrink-0 overflow-hidden bg-product">
          {image && <Image src={image} alt="" fill sizes="80px" className="object-cover" />}
        </div>
        <div className="min-w-0">
          <p className="font-bold">{pick(product.name_ar, product.name_en)}</p>
          <p className="text-sm text-muted tabular-nums">{money(unit)}</p>
        </div>
      </div>
      <ColorSwatches colors={product.colors} selected={color} onSelect={setColor} />
      <SizePills
        sizes={product.sizes}
        selected={size}
        invalid={invalid}
        onSelect={(s) => {
          setSize(s);
          setInvalid(false);
        }}
      />
      <div className="flex items-center gap-2 min-[360px]:gap-3">
        <QuantityStepper size="auto" value={qty} onChange={setQty} />
        <button
          type="button"
          onClick={add}
          className="flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1.5 border border-accent bg-ink px-3 text-sm font-bold text-white hover:bg-ink-soft"
        >
          <span className="truncate">{t.order.pickerAdd}</span>
          <span className="hidden shrink-0 tabular-nums min-[360px]:inline">• {money(unit * qty)}</span>
        </button>
      </div>
    </div>
  );
}
