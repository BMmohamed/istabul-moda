import Image from "next/image";
import Link from "next/link";
import { pickLocale, type Dict } from "@/i18n";
import type { Category, Locale, StoreSettings } from "@/types/store";

export function Footer({
  t,
  locale,
  settings,
  categories,
}: {
  t: Dict;
  locale: Locale;
  settings: StoreSettings;
  categories: Category[];
}) {
  const socials = [
    { href: settings.instagram_url, label: "Instagram" },
    { href: settings.facebook_url, label: "Facebook" },
  ].filter((s): s is { href: string; label: string } => Boolean(s.href));

  return (
    <footer className="mt-10 bg-ink text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-3">
            <Image src={settings.logo_url} alt="" width={48} height={48} className="rounded-full ring-1 ring-accent" />
            <div>
              <p className="text-lg font-bold">{pickLocale(settings.store_name_ar, settings.store_name_en, locale)}</p>
              <p className="text-xs font-semibold text-accent-sky">{pickLocale(settings.tagline_ar, settings.tagline_en, locale)}</p>
            </div>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">{t.footer.about}</p>
        </div>

        <nav aria-label={t.footer.shop}>
          <p className="mb-3 text-sm font-bold">{t.footer.shop}</p>
          <ul className="grid gap-2 text-sm text-white/70">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/?cat=${c.slug}#shop`} className="hover:text-white">
                  {pickLocale(c.name_ar, c.name_en, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {socials.length > 0 && (
          <div>
            <p className="mb-3 text-sm font-bold">{t.footer.follow}</p>
            <ul className="grid gap-2 text-sm text-white/70">
              {socials.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-4 text-xs text-white/50">{t.footer.rights(new Date().getFullYear())}</p>
      </div>
    </footer>
  );
}
