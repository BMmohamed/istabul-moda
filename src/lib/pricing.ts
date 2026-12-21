import type { ProductColor, ProductSize } from "@/types/store";

/** Unit price for a size: the size's own override, else the product base price. */
export function unitPriceFor(basePrice: number, size?: Pick<ProductSize, "price_usd"> | null): number {
  return size?.price_usd ?? basePrice;
}

export function cartKey(productId: string, colorNameAr?: string | null, sizeLabelAr?: string | null): string {
  return `${productId}__${colorNameAr ?? ""}__${sizeLabelAr ?? ""}`;
}

/** First in-stock color (or the first one) — the default selection. */
export function defaultColor(colors: ProductColor[]): ProductColor | null {
  return colors.find((c) => c.in_stock) ?? colors[0] ?? null;
}

/** Auto-select the size only when there is exactly one in-stock option. */
export function defaultSize(sizes: ProductSize[]): ProductSize | null {
  const available = sizes.filter((s) => s.in_stock);
  return available.length === 1 ? available[0] : null;
}

export const MAX_QTY = 20;
