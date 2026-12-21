import { mediaUrl } from "@/lib/media";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, MessageCircle, PencilLine, Truck } from "lucide-react";
import type { Dict } from "@/i18n";
import { whatsappHref } from "@/lib/query-url";
import { SectionHeader } from "./ProductSection";

export function Lookbook({ t }: { t: Dict }) {
  const tiles = [
    { href: "/?cat=dresses#shop", label: t.lookbook.dresses, img: mediaUrl("products/draped-off-shoulder-midi-dress/03.webp") },
    { href: "/?cat=sets#shop", label: t.lookbook.sets, img: mediaUrl("products/satin-panel-hoodie-set/02.webp") },
  ];
  return (
    <section className="mx-auto max-w-7xl px-4 pt-6 md:pt-10">
      <SectionHeader title={t.lookbook.title} aside={<span className="eyebrow">Lookbook</span>} />
      <div className="grid grid-cols-2 gap-3 md:gap-4">
        {tiles.map((tile) => (
          <Link key={tile.href} href={tile.href} className="group relative block aspect-[3/4] overflow-hidden bg-product md:aspect-[4/3]">
            <Image
              src={tile.img}
              alt=""
              fill
              sizes="(min-width: 768px) 50vw, 50vw"
              className="z-0 object-cover transition-transform duration-700 group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 z-0 bg-linear-to-t from-ink/85 via-ink/10 to-transparent" />
            <span className="absolute inset-x-3 bottom-3 z-10 text-base font-bold text-white md:text-xl">{tile.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function ShopTheLook({ t }: { t: Dict }) {
  return (
    <section className="py-6 md:py-10">
      <div className="mx-auto max-w-7xl px-4">
        <SectionHeader title={t.shopTheLook.title} aside={<span className="eyebrow">Shop the look</span>} />
      </div>
      <div className="mx-auto max-w-7xl md:px-4">
        <div className="grid border-line bg-card md:grid-cols-2 md:border">
          <div className="relative aspect-[4/5] max-h-[560px] w-full overflow-hidden bg-product md:aspect-auto md:min-h-[440px]">
            <Image src={mediaUrl("products/three-piece-active-set/03.webp")} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-line px-4 py-4 md:flex-col md:items-start md:justify-center md:gap-5 md:border-0 md:p-10">
            <p className="text-sm font-semibold md:text-2xl md:font-bold">{t.shopTheLook.caption}</p>
            <Link
              href="/product/three-piece-active-set"
              className="inline-flex min-h-11 items-center border border-ink px-5 text-sm font-semibold hover:bg-ink hover:text-white"
            >
              {t.shopTheLook.cta}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function TrustSection({ t }: { t: Dict }) {
  const items = [
    { icon: Truck, title: t.trust.delivery, text: t.trust.deliveryText },
    { icon: MessageCircle, title: t.trust.whatsapp, text: t.trust.whatsappText },
    { icon: BadgeCheck, title: t.trust.quality, text: t.trust.qualityText },
    { icon: PencilLine, title: t.trust.edit, text: t.trust.editText },
  ];
  return (
    <section className="mx-auto max-w-7xl px-4 py-6 md:py-10" aria-labelledby="trust-title">
      <h2 id="trust-title" className="sr-only">
        {t.trust.title}
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {items.map(({ icon: Icon, title, text }) => (
          <li key={title} className="border border-line bg-card p-4">
            <Icon className="size-6 text-accent" strokeWidth={1.75} />
            <p className="mt-3 text-sm font-bold">{title}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function WhatsAppInquiry({ t, number }: { t: Dict; number?: string | null }) {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-4">
      <div className="flex flex-col gap-4 border border-line bg-mist p-5 md:flex-row md:items-center md:justify-between md:p-8">
        <div className="flex items-start gap-3">
          <MessageCircle className="mt-0.5 size-7 shrink-0 text-accent" strokeWidth={1.75} />
          <div>
            <p className="text-lg font-bold">{t.inquiry.title}</p>
            <p className="mt-1 text-sm text-muted">{t.inquiry.text}</p>
          </div>
        </div>
        {number ? (
          <a
            href={whatsappHref(number, t.inquiry.message)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 border border-accent bg-ink px-6 text-sm font-semibold text-white hover:bg-ink-soft"
          >
            <MessageCircle className="size-4" />
            {t.inquiry.cta}
          </a>
        ) : (
          <p className="text-sm text-muted">{t.inquiry.unavailable}</p>
        )}
      </div>
    </section>
  );
}
