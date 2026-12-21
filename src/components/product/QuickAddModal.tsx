"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/components/providers/CartProvider";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { Sheet } from "@/components/ui/Sheet";
import { defaultColor, defaultSize, unitPriceFor } from "@/lib/pricing";
import type { ProductCardData, ProductColor, ProductSize } from "@/types/store";
import { useAddToCart } from "./useAddToCart";
import { ColorSwatches, SizePills } from "./VariantPicker";

/** Global quick-add bottom sheet (one instance, driven by CartContext). */
export function QuickAddModal() {
  const { quickAddProduct, closeQuickAdd } = useCart();
  const { t } = usePrefs();
  return (
    <Sheet open={Boolean(quickAddProduct)} onClose={closeQuickAdd} side="bottom" title={t.quickAdd.title}>
      {/* keyed so selections reset for each product */}
      {quickAddProduct && <QuickAddBody key={quickAddProduct.id} product={quickAddProduct} onDone={closeQuickAdd} />}
    </Sheet>
  );
}

function QuickAddBody({ product, onDone }: { product: ProductCardData; onDone: () => void }) {
  const { t, pick, money } = usePrefs();
  const addToCart = useAddToCart();
  const [color, setColor] = useState<ProductColor | null>(() => defaultColor(product.colors));
  const [size, setSize] = useState<ProductSize | null>(() => defaultSize(product.sizes));
  const [invalid, setInvalid] = useState(false);

  const image = product.images[color?.image_index ?? 0] ?? product.images[0];
  const name = pick(product.name_ar, product.name_en);
  const needsSize = product.sizes.length > 0 && !size;
  const canBuy = product.in_stock && (!color || color.in_stock);

  const submit = () => {
    if (needsSize) {
      setInvalid(true);
      return;
    }
    addToCart(product, color, size);
    onDone();
  };

  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-4 pt-4">
      <div className="flex gap-3">
        <div className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden bg-product">
          {image && <Image src={image} alt="" fill sizes="80px" className="object-cover" />}
        </div>
        <div className="min-w-0">
          <p className="font-bold leading-snug">{name}</p>
          <p className="mt-1 text-sm font-semibold tabular-nums">{money(unitPriceFor(product.base_price, size))}</p>
          <Link href={`/product/${product.slug}`} onClick={onDone} className="mt-1 inline-block text-xs font-semibold text-accent underline underline-offset-4">
            {t.quickAdd.viewDetails}
          </Link>
        </div>
      </div>

      <div className="mt-5 grid gap-5">
        <ColorSwatches colors={product.colors} selected={color} onSelect={setColor} />
        <SizePills
          sizes={product.sizes}
          selected={size}
          invalid={invalid && needsSize}
          onSelect={(s) => {
            setSize(s);
            setInvalid(false);
          }}
        />
      </div>

      <button
        type="button"
        onClick={submit}
        disabled={!canBuy}
        className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 border border-accent bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-soft disabled:border-line disabled:bg-mist disabled:text-muted"
      >
        <ShoppingBag className="size-4" />
        {!canBuy ? t.product.unavailable : needsSize && invalid ? t.product.chooseSizeFirst : t.product.addToCart}
      </button>
    </div>
  );
}
