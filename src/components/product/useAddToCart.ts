"use client";

import { useCallback } from "react";
import { useCart } from "@/components/providers/CartProvider";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { cartKey, unitPriceFor } from "@/lib/pricing";
import type { Product, ProductCardData, ProductColor, ProductSize } from "@/types/store";

type Addable = Pick<Product | ProductCardData, "id" | "slug" | "name_ar" | "name_en" | "base_price" | "images">;

export function useAddToCart() {
  const { add } = useCart();
  const { pick, t } = usePrefs();
  const toast = useToast();

  return useCallback(
    (product: Addable, color: ProductColor | null, size: ProductSize | null, quantity = 1) => {
      const image = product.images[color?.image_index ?? 0] ?? product.images[0] ?? null;
      add(
        {
          key: cartKey(product.id, color?.name_ar, size?.label_ar),
          productId: product.id,
          slug: product.slug,
          name_ar: product.name_ar,
          name_en: product.name_en,
          image,
          color: color ? { name_ar: color.name_ar, name_en: color.name_en, hex: color.hex } : null,
          size: size ? { label_ar: size.label_ar, label_en: size.label_en } : null,
          unitPrice: unitPriceFor(product.base_price, size),
        },
        quantity,
      );
      toast(t.toast.added(pick(product.name_ar, product.name_en)));
    },
    [add, pick, t, toast],
  );
}
