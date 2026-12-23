import "server-only";
import { unstable_cache } from "next/cache";
import { normalizeSearch } from "@/lib/search";
import { dbError, supabaseServer } from "@/lib/supabase/server";
import type { Category, Product, ProductCardData, ProductPage, ProductQuery, SortKey } from "@/types/store";

/*
 * Catalog repository over Supabase. Every list is SERVER-PAGINATED (never the full
 * products table). Detail reads are cached with tags so admin writes (Phase 5) can
 * call revalidateTag(CATALOG_TAGS.*) for on-demand ISR. Product lists are never cached.
 */

export const STOREFRONT_PAGE_SIZE = 20;

export const CATALOG_TAGS = {
  categories: "categories",
  products: "products",
  product: (slug: string) => `product:${slug}`,
} as const;

const CARD_COLUMNS = "id, slug, sku, name_ar, name_en, base_price, compare_at_price, images, colors, sizes, in_stock";
export const PRODUCT_COLUMNS =
  "id, category_id, sku, name_ar, name_en, slug, subtitle_ar, subtitle_en, description_ar, description_en, base_price, compare_at_price, images, colors, sizes, specs, size_guide, in_stock, is_featured, is_active, sort_order, created_at, updated_at";
export const CATEGORY_COLUMNS = "id, slug, name_ar, name_en, image_url, default_size_guide, sort_order, is_active, created_at";

const SORTS: SortKey[] = ["new", "price_asc", "price_desc"];

type RawParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** URL search params → validated query (unknown values fall back to defaults). */
export function parseProductQuery(params: RawParams): ProductQuery {
  const q = first(params.q)?.slice(0, 80).trim() || undefined;
  const cat = first(params.cat)?.trim().slice(0, 60) || undefined;
  const size = first(params.size)?.trim().slice(0, 30) || undefined;
  const sortRaw = first(params.sort) as SortKey | undefined;
  const sort = sortRaw && SORTS.includes(sortRaw) ? sortRaw : "new";
  const inStock = first(params.inStock) === "1";
  const pageNum = Number.parseInt(first(params.page) ?? "1", 10);
  const page = Number.isFinite(pageNum) && pageNum > 0 ? Math.min(pageNum, 50) : 1;
  return { q, cat, size, sort, inStock, page };
}

/** Escape LIKE wildcards in a user term (PostgREST also treats `*` as a wildcard). */
export const likeTerm = (term: string) => `%${term.replace(/[\\%_*]/g, (c) => (c === "*" ? "" : `\\${c}`))}%`;

/**
 * Filtered, sorted page of products.
 * `cumulative` returns pages 1..page (used by the homepage "Load more" which
 * renders everything loaded so far on the server).
 */
export async function listProducts(
  query: ProductQuery,
  { pageSize = STOREFRONT_PAGE_SIZE, cumulative = false }: { pageSize?: number; cumulative?: boolean } = {},
): Promise<ProductPage> {
  const empty: ProductPage = { items: [], total: 0, page: query.page, pageSize, hasMore: false };

  let categoryId: string | undefined;
  if (query.cat) {
    categoryId = (await listCategories()).find((c) => c.slug === query.cat)?.id;
    if (!categoryId) return empty;
  }

  let req = supabaseServer().from("products").select(CARD_COLUMNS, { count: "exact" }).eq("is_active", true);
  if (categoryId) req = req.eq("category_id", categoryId);
  if (query.inStock) req = req.eq("in_stock", true);
  // jsonb containment needs a JSON string (an array would be sent as a Postgres array literal)
  if (query.size) req = req.contains("sizes", JSON.stringify([{ label_ar: query.size, in_stock: true }]));
  if (query.q) {
    // Same normalization as the `search_text` trigger; every term must match (trigram GIN index).
    for (const term of normalizeSearch(query.q).split(" ").filter(Boolean).slice(0, 6)) {
      req = req.ilike("search_text", likeTerm(term));
    }
  }

  if (query.sort === "price_asc") req = req.order("base_price", { ascending: true }).order("id");
  else if (query.sort === "price_desc") req = req.order("base_price", { ascending: false }).order("id");
  else req = req.order("created_at", { ascending: false }).order("sort_order").order("id");

  const start = cumulative ? 0 : (query.page - 1) * pageSize;
  const end = query.page * pageSize;
  const { data, count, error } = await req.range(start, end - 1);
  if (error) throw dbError("listProducts", error);

  const total = count ?? 0;
  return {
    items: (data ?? []) as ProductCardData[],
    total,
    page: query.page,
    pageSize,
    hasMore: end < total,
  };
}

export const listCategories = unstable_cache(
  async (): Promise<Category[]> => {
    const { data, error } = await supabaseServer()
      .from("categories")
      .select(CATEGORY_COLUMNS)
      .eq("is_active", true)
      .order("sort_order");
    if (error) throw dbError("listCategories", error);
    return (data ?? []) as Category[];
  },
  ["catalog:categories"],
  { tags: [CATALOG_TAGS.categories], revalidate: 3600 },
);

/**
 * Homepage category cards, keyed by slug. Only categories with at least one active product are
 * listed; the image is the admin's category image, else the newest product photo.
 */
export const listCategoryCovers = unstable_cache(
  async (): Promise<Record<string, string | null>> => {
    const categories = await listCategories();
    const covers = await Promise.all(
      categories.map(async (c) => {
        const { data, error } = await supabaseServer()
          .from("products")
          .select("images")
          .eq("category_id", c.id)
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .order("sort_order")
          .limit(1);
        if (error) throw dbError("listCategoryCovers", error);
        if (!data?.length) return null;
        return [c.slug, c.image_url || (data[0].images as string[])?.[0] || null] as const;
      }),
    );
    return Object.fromEntries(covers.filter((e) => e !== null));
  },
  ["catalog:category-covers"],
  { tags: [CATALOG_TAGS.categories, CATALOG_TAGS.products], revalidate: 3600 },
);

const SIZE_ORDER = ["S", "M", "L", "XL"];

/** Distinct size labels in stock across the catalog (for the size filter). */
export const listSizeOptions = unstable_cache(
  async (): Promise<string[]> => {
    const { data, error } = await supabaseServer().rpc("list_size_options");
    if (error) throw dbError("listSizeOptions", error);
    return ((data as string[] | null) ?? []).sort((a, b) => {
      const ia = SIZE_ORDER.indexOf(a);
      const ib = SIZE_ORDER.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return a.localeCompare(b, "en", { numeric: true });
    });
  },
  ["catalog:sizes"],
  { tags: [CATALOG_TAGS.products], revalidate: 3600 },
);

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  return unstable_cache(
    async () => {
      const { data, error } = await supabaseServer()
        .from("products")
        .select(PRODUCT_COLUMNS)
        .eq("slug", slug)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw dbError("getProductBySlug", error);
      return (data as Product | null) ?? null;
    },
    ["catalog:product", slug],
    { tags: [CATALOG_TAGS.products, CATALOG_TAGS.product(slug)], revalidate: 3600 },
  )();
}

export async function getCategoryById(id: string): Promise<Category | null> {
  return (await listCategories()).find((c) => c.id === id) ?? null;
}
