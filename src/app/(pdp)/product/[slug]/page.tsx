import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductHeader } from "@/components/layout/ProductHeader";
import { ProductDetail } from "@/components/product/ProductDetail";
import { pickLocale } from "@/i18n";
import { getCategoryById, getProductBySlug } from "@/lib/catalog";
import { formatMoney } from "@/lib/currency";
import { getPrefs } from "@/lib/prefs";
import { clip, ogAlternate, ogLocale } from "@/lib/seo";

// On-demand rendering for any slug; never pre-generate the whole catalog.
// (No loading.tsx here on purpose, so unknown slugs return a real HTTP 404.)
export const dynamicParams = true;

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const [product, { locale, settings }] = await Promise.all([getProductBySlug(slug), getPrefs()]);
  if (!product) return { title: locale === "en" ? "Product not found" : "المنتج غير موجود", robots: { index: false } };
  const category = await getCategoryById(product.category_id);
  const store = pickLocale(settings.store_name_ar, settings.store_name_en, locale);
  const name = pickLocale(product.name_ar, product.name_en, locale);
  const catName = category ? pickLocale(category.name_ar, category.name_en, locale) : null;
  const price = formatMoney(Number(product.base_price), settings.primary_currency, locale).replace(/[\u2066-\u2069]/g, "");
  const colors = product.colors.map((c) => pickLocale(c.name_ar, c.name_en, locale)).slice(0, 6).join(locale === "en" ? ", " : "، ");
  const base = pickLocale(product.description_ar, product.description_en, locale) || pickLocale(product.subtitle_ar, product.subtitle_en, locale);
  const description = clip(
    [base, colors && (locale === "en" ? `Colors: ${colors}.` : `الألوان: ${colors}.`), price].filter(Boolean).join(" · "),
  );
  const url = `/product/${product.slug}`;
  const images = product.images.slice(0, 4).map((src) => ({ url: src, alt: name }));
  return {
    title: catName ? `${name} — ${catName}` : name,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      title: `${name} | ${store}`,
      description,
      url,
      siteName: store,
      locale: ogLocale(locale),
      alternateLocale: [ogAlternate(locale)],
      images,
    },
    twitter: { card: "summary_large_image", title: name, description, images: images.slice(0, 1).map((i) => i.url) },
    other: {
      "product:price:amount": String(Number(product.base_price)),
      "product:price:currency": settings.primary_currency,
      "product:availability": product.in_stock ? "in stock" : "out of stock",
    },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const category = await getCategoryById(product.category_id);
  const sizeGuide = product.size_guide ?? category?.default_size_guide ?? null;

  return (
    <>
      <ProductHeader
        wish={{
          productId: product.id,
          slug: product.slug,
          name_ar: product.name_ar,
          name_en: product.name_en,
          image: product.images[0] ?? null,
          base_price: product.base_price,
        }}
      />
      <main>
        <ProductDetail product={product} categoryEyebrow={category?.name_en ?? null} sizeGuide={product.sizes.length ? sizeGuide : null} />
      </main>
    </>
  );
}
