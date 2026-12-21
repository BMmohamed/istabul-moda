import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { TopBar } from "@/components/layout/TopBar";
import { listCategories } from "@/lib/catalog";
import { getPrefs } from "@/lib/prefs";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [{ t, locale, settings }, categories] = await Promise.all([getPrefs(), listCategories()]);
  return (
    <>
      <TopBar />
      <Header categories={categories} />
      <main>{children}</main>
      <Footer t={t} locale={locale} settings={settings} categories={categories} />
    </>
  );
}
