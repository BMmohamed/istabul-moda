import { mediaUrl } from "@/lib/media";
import type { Metadata } from "next";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { ShopTheLook, TrustSection, WhatsAppInquiry } from "@/components/home/Editorial";
import { Hero } from "@/components/home/Hero";
import { ProductSection } from "@/components/home/ProductSection";
import { SearchFilters } from "@/components/home/SearchFilters";
import { pickLocale } from "@/i18n";
import { listCategories, listCategoryCovers, listProducts, listSizeOptions, parseProductQuery } from "@/lib/catalog";
import { getPrefs } from "@/lib/prefs";
import { hasActiveFilters } from "@/lib/query-url";
import { clip, ogAlternate, ogLocale } from "@/lib/seo";

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const query = parseProductQuery(await searchParams);
  const [{ locale, settings }, categories] = await Promise.all([getPrefs(), listCategories()]);
  const store = pickLocale(settings.store_name_ar, settings.store_name_en, locale);
  const tagline = pickLocale(settings.tagline_ar, settings.tagline_en, locale);
  const hero = pickLocale(settings.hero_title_ar, settings.hero_title_en, locale).replace(/\s+/g, " ");
  const category = categories.find((c) => c.slug === query.cat);
  const catName = category ? pickLocale(category.name_ar, category.name_en, locale) : null;
  const description = clip(
    locale === "en"
      ? `${hero}. Curated Turkish womenswear${catName ? ` — ${catName}` : ""}, delivered to every governorate. Order easily on WhatsApp.`
      : `${hero}. أزياء نسائية تركية مختارة${catName ? ` — ${catName}` : ""} مع توصيل لكل المحافظات. اطلبي بسهولة عبر واتساب.`,
  );
  const title = catName ? `${catName} | ${store}` : `${store} — ${tagline}`;
  const image = settings.hero_image_url || category?.image_url || mediaUrl("products/embroidered-zip-hoodie-set/06.webp");
  const filtered = !!(query.q || query.size || query.inStock || query.page > 1 || query.sort !== "new");
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: category ? `/?cat=${encodeURIComponent(category.slug)}` : "/" },
    // filtered/search result pages are thin duplicates of the catalog
    robots: filtered ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      title,
      description,
      siteName: store,
      locale: ogLocale(locale),
      alternateLocale: [ogAlternate(locale)],
      url: category ? `/?cat=${encodeURIComponent(category.slug)}` : "/",
      images: [{ url: image, alt: store }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const query = parseProductQuery(await searchParams);
  const [{ t, locale, settings }, categories, covers, sizes, page] = await Promise.all([
    getPrefs(),
    listCategories(),
    listCategoryCovers(),
    listSizeOptions(),
    // Server-side pagination: pages 1..N rendered for "Load more".
    listProducts(query, { cumulative: true }),
  ]);

  const filtered = hasActiveFilters(query);
  const category = categories.find((c) => c.slug === query.cat);
  const title = query.q
    ? t.grid.results
    : category
      ? pickLocale(category.name_ar, category.name_en, locale)
      : t.grid.newArrivals;

  return (
    <>
      <Hero t={t} locale={locale} settings={settings} />
      <div id="shop" className="scroll-mt-16">
        <CategoryStrip t={t} locale={locale} categories={categories} covers={covers} query={query} />
        <SearchFilters query={query} sizes={sizes} />
      </div>
      <ProductSection t={t} title={title} page={page} query={query} />
      {!filtered && <ShopTheLook t={t} />}
      <TrustSection t={t} />
      <WhatsAppInquiry t={t} number={settings.whatsapp_number} />
    </>
  );
}
