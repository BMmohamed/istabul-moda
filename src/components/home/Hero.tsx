import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { pickLocale, type Dict } from "@/i18n";
import type { Locale, StoreSettings } from "@/types/store";

/**
 * Layering is explicit and positive: image + overlay at z-0, content at z-10
 * (never a negative z-index under a colored container).
 */
export function Hero({ t, locale, settings }: { t: Dict; locale: Locale; settings: StoreSettings }) {
  const title = pickLocale(settings.hero_title_ar, settings.hero_title_en, locale);
  const badge = pickLocale(settings.hero_badge_ar, settings.hero_badge_en, locale);
  return (
    <section className="relative isolate overflow-hidden bg-ink">
      <div className="relative h-[min(72svh,640px)] min-h-[420px] md:h-[560px]">
        {settings.hero_image_url && (
          <div className="absolute inset-y-0 end-0 z-0 w-full md:w-3/5">
            <Image
              src={settings.hero_image_url}
              alt=""
              fill
              priority
              sizes="(min-width: 768px) 60vw, 100vw"
              className="object-cover object-center"
            />
          </div>
        )}
        {/* mobile: fade up from bottom; desktop: fade from the text side */}
        <div className="absolute inset-0 z-0 bg-linear-to-t from-ink via-ink/55 to-ink/5 md:from-ink md:from-40% md:via-ink/70 md:to-transparent md:ltr:bg-linear-to-r md:rtl:bg-linear-to-l" />

        <div className="relative z-10 mx-auto flex h-full max-w-7xl items-end px-4 pb-10 md:items-center md:pb-0">
          <div className="max-w-lg">
            {badge && <p className="eyebrow mb-3 text-white/75">{badge}</p>}
            <h1 className="whitespace-pre-line text-[2rem] font-bold leading-tight text-white sm:text-4xl md:text-5xl">{title}</h1>
            <Link
              href="/#shop"
              className="mt-6 inline-flex min-h-12 items-center gap-3 border border-accent px-6 text-sm font-semibold text-white transition-colors hover:bg-accent"
            >
              {t.hero.cta}
              <ArrowRight className="size-4 rtl:-scale-x-100" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
