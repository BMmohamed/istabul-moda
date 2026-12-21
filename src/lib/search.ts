/**
 * Search normalization. MUST stay 100% identical to the SQL `normalize_search()`
 * function that maintains `products.search_text` (Phase 3).
 *   - lowercase
 *   - strip Arabic diacritics (U+064B–U+0652) and tatweel (U+0640)
 *   - أ/إ/آ → ا, ة → ه, ى → ي
 *   - collapse whitespace
 */
export function normalizeSearch(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildSearchText(parts: (string | null | undefined)[]): string {
  return normalizeSearch(parts.filter(Boolean).join(" "));
}

/** Every whitespace-separated term must appear in the haystack. */
export function matchesSearch(searchText: string, query: string): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  return q.split(" ").every((term) => searchText.includes(term));
}
