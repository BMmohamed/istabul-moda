import type { Metadata, Viewport } from "next";
import { fontVariables } from "./fonts";
import "./globals.css";
import { StoreAnalytics } from "@/components/layout/StoreAnalytics";
import { PrefsProvider } from "@/components/providers/PrefsProvider";
import { StoreProviders } from "@/components/providers/StoreProviders";
import { LOCALE_COOKIE } from "@/i18n";
import { getPrefs } from "@/lib/prefs";
import { ogAlternate, ogLocale, siteUrl } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, settings } = await getPrefs();
  const name = locale === "en" ? settings.store_name_en || settings.store_name_ar : settings.store_name_ar;
  const tagline = locale === "en" ? settings.tagline_en || settings.tagline_ar : settings.tagline_ar;
  const description =
    locale === "en" ? "Curated Turkish womenswear — order easily on WhatsApp." : "أزياء نسائية تركية مختارة — اطلبي بسهولة عبر واتساب.";
  return {
    metadataBase: siteUrl(),
    title: { default: `${name} — ${tagline}`, template: `%s | ${name}` },
    description,
    applicationName: name,
    openGraph: {
      type: "website",
      siteName: name,
      locale: ogLocale(locale),
      alternateLocale: [ogAlternate(locale)],
      description,
    },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = {
  themeColor: "#0f1a2e",
  width: "device-width",
  initialScale: 1,
};

/**
 * If the locale cookie was cleared but localStorage still remembers a choice,
 * restore the cookie before paint (reload only when the language differs).
 */
const localeSyncScript = `(function(){try{var k=${JSON.stringify(LOCALE_COOKIE)};if(document.cookie.indexOf(k+'=')>-1)return;var l=localStorage.getItem(k);if(l!=='ar'&&l!=='en')return;document.cookie=k+'='+l+'; path=/; max-age=31536000; samesite=lax';if(l!==document.documentElement.lang)location.reload();}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dir, currency, settings } = await getPrefs();
  return (
    <html lang={locale} dir={dir} className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: localeSyncScript }} />
      </head>
      <body className="min-h-svh">
        <PrefsProvider initialLocale={locale} initialCurrency={currency} settings={settings}>
          <StoreProviders>{children}</StoreProviders>
        </PrefsProvider>
        <StoreAnalytics />
      </body>
    </html>
  );
}
