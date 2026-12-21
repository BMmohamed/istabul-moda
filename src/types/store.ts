export type Locale = "ar" | "en";
export type Dir = "rtl" | "ltr";

/** Currency codes the storefront can display. */
export type CurrencyCode = "USD" | "SYP" | "TRY";

export interface ProductColor {
  name_ar: string;
  name_en?: string | null;
  hex: string;
  in_stock: boolean;
  /** 0-based index into `Product.images` shown when this color is selected. */
  image_index?: number | null;
}

export interface ProductSize {
  label_ar: string;
  label_en?: string | null;
  detail_ar?: string | null;
  detail_en?: string | null;
  /** Optional price override; null → `base_price`. */
  price_usd?: number | null;
  in_stock: boolean;
}

export type SpecKey = "fabric" | "fit" | "season" | "care" | "origin";

export type ProductSpecs = Partial<Record<SpecKey, { ar: string; en?: string | null }>>;

export interface SizeGuide {
  columns_ar: string[];
  columns_en?: string[] | null;
  rows: { label: string; values: string[] }[];
  note_ar?: string | null;
  note_en?: string | null;
}

export interface Category {
  id: string;
  slug: string;
  name_ar: string;
  name_en?: string | null;
  image_url?: string | null;
  default_size_guide?: SizeGuide | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  category_id: string;
  sku?: string | null;
  name_ar: string;
  name_en?: string | null;
  slug: string;
  subtitle_ar?: string | null;
  subtitle_en?: string | null;
  description_ar?: string | null;
  description_en?: string | null;
  base_price: number;
  compare_at_price?: number | null;
  images: string[];
  colors: ProductColor[];
  sizes: ProductSize[];
  specs: ProductSpecs;
  size_guide?: SizeGuide | null;
  in_stock: boolean;
  is_featured: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

/** Lean shape sent to product cards (never the full row). */
export type ProductCardData = Pick<
  Product,
  "id" | "slug" | "sku" | "name_ar" | "name_en" | "base_price" | "compare_at_price" | "images" | "colors" | "sizes" | "in_stock"
>;

export interface StoreSettings {
  store_name_ar: string;
  store_name_en?: string | null;
  tagline_ar: string;
  tagline_en?: string | null;
  announcement_ar?: string | null;
  announcement_en?: string | null;
  hero_badge_ar?: string | null;
  hero_badge_en?: string | null;
  hero_title_ar: string;
  hero_title_en?: string | null;
  logo_url: string;
  hero_image_url?: string | null;
  whatsapp_number?: string | null;
  primary_currency: CurrencyCode;
  secondary_currency?: CurrencyCode | null;
  enable_dual_currency: boolean;
  exchange_rate: number;
  default_currency: CurrencyCode;
  instagram_url?: string | null;
  facebook_url?: string | null;
}

export type SortKey = "new" | "price_asc" | "price_desc";

export interface ProductQuery {
  q?: string;
  cat?: string;
  size?: string;
  sort: SortKey;
  inStock: boolean;
  page: number;
}

export interface ProductPage {
  items: ProductCardData[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/** A line in the visitor's bag (localStorage). Prices here are DISPLAY ONLY — the server re-prices every order. */
export interface CartItem {
  /** `${productId}__${colorNameAr ?? ''}__${sizeLabelAr ?? ''}` */
  key: string;
  productId: string;
  slug: string;
  name_ar: string;
  name_en?: string | null;
  image?: string | null;
  color?: { name_ar: string; name_en?: string | null; hex: string } | null;
  size?: { label_ar: string; label_en?: string | null } | null;
  unitPrice: number;
  quantity: number;
}

export interface WishlistItem {
  productId: string;
  slug: string;
  name_ar: string;
  name_en?: string | null;
  image?: string | null;
  base_price: number;
  addedAt: number;
}
