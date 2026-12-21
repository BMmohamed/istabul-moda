"use client";

import { useState } from "react";
import { ShoppingBag, Truck } from "lucide-react";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { defaultColor, defaultSize, unitPriceFor } from "@/lib/pricing";
import type { Product, ProductColor, ProductSize, SizeGuide, SpecKey } from "@/types/store";
import { Gallery } from "./Gallery";
import { SizeGuideSheet } from "./SizeGuideSheet";
import { useAddToCart } from "./useAddToCart";
import { ColorSwatches, QuantityStepper, SizePills } from "./VariantPicker";

const SPEC_ORDER: SpecKey[] = ["fabric", "fit", "season", "care", "origin"];

export function ProductDetail({
  product,
  categoryEyebrow,
  sizeGuide,
}: {
  product: Product;
  /** Latin category label for the editorial eyebrow, e.g. "SETS & TRACKSUITS". */
  categoryEyebrow: string | null;
  sizeGuide: SizeGuide | null;
}) {
  const { t, pick, money } = usePrefs();
  const addToCart = useAddToCart();

  const [color, setColor] = useState<ProductColor | null>(() => defaultColor(product.colors));
  const [size, setSize] = useState<ProductSize | null>(() => defaultSize(product.sizes));
  const [qty, setQty] = useState(1);
  const [imageIndex, setImageIndex] = useState(() => defaultColor(product.colors)?.image_index ?? 0);
  const [guideOpen, setGuideOpen] = useState(false);
  const [invalid, setInvalid] = useState(false);

  const name = pick(product.name_ar, product.name_en);
  const subtitle = pick(product.subtitle_ar, product.subtitle_en);
  const description = pick(product.description_ar, product.description_en);
  const unit = unitPriceFor(product.base_price, size);
  const needsSize = product.sizes.length > 0 && !size;
  const canBuy = product.in_stock && (!color || color.in_stock);

  const selectColor = (c: ProductColor) => {
    setColor(c);
    if (c.image_index != null && c.image_index < product.images.length) setImageIndex(c.image_index);
  };

  const submit = () => {
    if (needsSize) {
      setInvalid(true);
      document.getElementById("size-picker")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    addToCart(product, color, size, qty);
    setQty(1);
  };

  const specs = SPEC_ORDER.flatMap((key) => {
    const v = product.specs[key];
    return v ? [{ key, label: t.product.specs[key], value: pick(v.ar, v.en) }] : [];
  });

  return (
    <div className="mx-auto max-w-7xl pb-28 md:grid md:grid-cols-2 md:gap-10 md:px-4 md:py-8 md:pb-12">
      <div className="md:sticky md:top-20 md:self-start">
        <Gallery images={product.images} alt={name} index={imageIndex} onIndexChange={setImageIndex} />
      </div>

      <div className="px-4 pt-5 md:px-0 md:pt-0">
        <div className="flex items-start justify-between gap-3">
          {categoryEyebrow && <p className="eyebrow min-w-0 truncate pt-1 text-accent">{categoryEyebrow}</p>}
          <span
            className={`ms-auto shrink-0 border px-3 py-1 text-xs font-semibold ${
              canBuy ? "border-line bg-card text-ink" : "border-line bg-mist text-muted"
            }`}
          >
            {canBuy ? t.product.inStock : t.product.outOfStock}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-bold leading-snug md:text-3xl">{name}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
        {product.sku && (
          <p className="mt-1 text-xs text-muted">
            {t.product.sku}: <span className="font-latin tabular-nums">{product.sku}</span>
          </p>
        )}

        <div className="mt-5 flex items-center justify-between gap-3 border-b border-line pb-5">
          <p className="text-sm font-semibold text-accent">{t.product.fastShipping}</p>
          <p className="flex items-baseline gap-2">
            {product.compare_at_price && product.compare_at_price > unit && (
              <s className="text-sm tabular-nums text-muted">{money(product.compare_at_price)}</s>
            )}
            <span className="text-2xl font-bold tabular-nums">{money(unit)}</span>
          </p>
        </div>

        <div className="mt-5 grid gap-6">
          <ColorSwatches colors={product.colors} selected={color} onSelect={selectColor} />
          <div id="size-picker" className="scroll-mt-24">
            <SizePills
              sizes={product.sizes}
              selected={size}
              invalid={invalid && needsSize}
              onSelect={(s) => {
                setSize(s);
                setInvalid(false);
              }}
              onOpenGuide={sizeGuide ? () => setGuideOpen(true) : undefined}
            />
          </div>
        </div>

        {(description || specs.length > 0) && (
          <section className="mt-8 border-t border-line pt-6">
            <h2 className="text-lg font-bold">{t.product.details}</h2>
            {description && <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>}
            {specs.length > 0 && (
              <dl className="mt-4 divide-y divide-line border-y border-line">
                {specs.map((s) => (
                  <div key={s.key} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                    <dt className="shrink-0 text-muted">{s.label}</dt>
                    <dd className="text-end font-bold">{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        )}

        <p className="mt-5 flex items-center justify-center gap-2 border border-line bg-mist px-4 py-3.5 text-sm">
          <Truck className="size-4 text-ink" />
          {t.product.delivery}
        </p>

        {/* Sticky bottom bar on mobile; inline on desktop */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 px-4 py-3 backdrop-blur md:static md:mt-6 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
          <div className="mx-auto flex max-w-xl items-center gap-2 min-[360px]:gap-3 md:max-w-none">
            <QuantityStepper size="auto" value={qty} onChange={setQty} />
            <button
              type="button"
              onClick={submit}
              disabled={!canBuy}
              className="flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1.5 border border-accent bg-ink px-2.5 text-sm font-semibold text-white hover:bg-ink-soft disabled:border-line disabled:bg-mist disabled:text-muted"
            >
              <ShoppingBag className="hidden size-4 shrink-0 min-[360px]:block" />
              <span className="truncate">
                {!canBuy
                  ? t.product.unavailable
                  : invalid && needsSize
                    ? t.product.chooseSizeFirst
                    : t.product.addToCart}
              </span>
              {canBuy && !(invalid && needsSize) && <span className="shrink-0 tabular-nums">• {money(unit * qty)}</span>}
            </button>
          </div>
        </div>
      </div>

      {sizeGuide && <SizeGuideSheet guide={sizeGuide} open={guideOpen} onClose={() => setGuideOpen(false)} />}
    </div>
  );
}
