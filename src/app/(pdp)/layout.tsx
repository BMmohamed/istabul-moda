import { Footer } from "@/components/layout/Footer";
import { listCategories } from "@/lib/catalog";
import { getPrefs } from "@/lib/prefs";

/** Product pages get their own minimal header (rendered by the page) — no top bar. */
export default async function ProductLayout({ children }: { children: React.ReactNode }) {
  const [{ t, locale, settings }, categories] = await Promise.all([getPrefs(), listCategories()]);
  return (
    <>
      {children}
      <Footer t={t} locale={locale} settings={settings} categories={categories} />
    </>
  );
}
