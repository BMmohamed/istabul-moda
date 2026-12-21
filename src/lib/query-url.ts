import type { ProductQuery } from "@/types/store";

/**
 * Builds a homepage URL for a product query, omitting defaults.
 * Any change other than `page` resets pagination to page 1.
 */
export function productQueryHref(current: ProductQuery, patch: Partial<ProductQuery> = {}): string {
  const next: ProductQuery = { ...current, ...patch };
  if (!("page" in patch)) next.page = 1;
  const sp = new URLSearchParams();
  if (next.cat) sp.set("cat", next.cat);
  if (next.q) sp.set("q", next.q);
  if (next.size) sp.set("size", next.size);
  if (next.sort && next.sort !== "new") sp.set("sort", next.sort);
  if (next.inStock) sp.set("inStock", "1");
  if (next.page > 1) sp.set("page", String(next.page));
  const s = sp.toString();
  return s ? `/?${s}` : "/";
}

export function hasActiveFilters(q: ProductQuery): boolean {
  return Boolean(q.q || q.size || q.inStock || q.sort !== "new");
}

export function whatsappHref(number: string, text: string): string {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
