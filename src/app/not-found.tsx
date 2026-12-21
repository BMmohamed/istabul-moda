import type { Metadata } from "next";
import { SystemScreen } from "@/components/layout/SystemScreen";
import { pickLocale } from "@/i18n";
import { getPrefs } from "@/lib/prefs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getPrefs();
  return { title: t.system.notFoundTitle, robots: { index: false } };
}

export default async function NotFound() {
  const { t, locale, settings } = await getPrefs();
  return (
    <SystemScreen
      code={t.system.notFoundCode}
      title={t.system.notFoundTitle}
      text={t.system.notFoundText}
      logo={settings.logo_url}
      storeName={pickLocale(settings.store_name_ar, settings.store_name_en, locale)}
      homeLabel={t.system.backHome}
    />
  );
}
