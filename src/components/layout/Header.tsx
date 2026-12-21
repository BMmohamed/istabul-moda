"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Heart, Menu, Package, Search, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/providers/CartProvider";
import { useWishlist } from "@/components/providers/WishlistProvider";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { Sheet } from "@/components/ui/Sheet";
import { CurrencyToggle, LanguageChoice, LanguageToggle } from "./PrefToggles";
import { CountBadge } from "@/components/ui/CountBadge";
import { listRecentOrders } from "@/lib/order-tokens";
import type { Category } from "@/types/store";

export function BrandMark({ size = 36 }: { size?: number }) {
  const { settings, pick } = usePrefs();
  return (
    <Link href="/" className="flex min-w-0 items-center justify-center gap-2" aria-label={pick(settings.store_name_ar, settings.store_name_en)}>
      <Image
        src={settings.logo_url}
        alt=""
        width={size}
        height={size}
        priority
        className="shrink-0 rounded-full ring-1 ring-accent"
      />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-lg font-bold text-white">{pick(settings.store_name_ar, settings.store_name_en)}</span>
        <span className="truncate text-xs font-semibold text-accent-sky">{pick(settings.tagline_ar, settings.tagline_en)}</span>
      </span>
    </Link>
  );
}

const iconBtn = "grid size-10 shrink-0 place-items-center text-white hover:text-accent-sky";

export function Header({ categories }: { categories: Category[] }) {
  const { t, pick } = usePrefs();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  // read this device's saved order links each time the menu opens (localStorage → client only)
  const [recent, setRecent] = useState<{ code: string; href: string }[]>([]);
  const openMenu = () => {
    setRecent(listRecentOrders().slice(0, 5));
    setMenuOpen(true);
  };
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const { count, openDrawer } = useCart();
  const wishlist = useWishlist();

  const focusSearch = () => {
    const input = document.getElementById("site-search") as HTMLInputElement | null;
    if (input) {
      input.scrollIntoView({ behavior: "smooth", block: "center" });
      input.focus({ preventScroll: true });
    } else {
      router.push("/#shop");
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink">
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-0.5 px-1.5 sm:px-4">
        <div className="flex items-center">
          <button type="button" className={iconBtn} onClick={openMenu} aria-label={t.nav.menu} aria-expanded={menuOpen}>
            <Menu className="size-6" />
          </button>
          <button type="button" className={iconBtn} onClick={focusSearch} aria-label={t.nav.search}>
            <Search className="size-[22px]" />
          </button>
        </div>

        <BrandMark />

        <div className="flex items-center">
          <LanguageToggle />
          <button type="button" className={`${iconBtn} relative`} onClick={openDrawer} aria-label={t.nav.cart}>
            <ShoppingBag className="size-6" />
            {count > 0 && <CountBadge n={count} />}
          </button>
        </div>
      </div>

      <Sheet open={menuOpen} onClose={closeMenu} side="start" title={t.nav.menu}>
        <nav aria-label={t.nav.categories} className="px-4 py-4">
          <p className="mb-2 text-xs font-semibold text-muted">{t.nav.categories}</p>
          <ul className="divide-y divide-line border-y border-line">
            <li>
              <Link href="/#shop" onClick={closeMenu} className="flex min-h-12 items-center justify-between font-semibold">
                {t.nav.allProducts}
                <ChevronLeft className="size-4 text-muted ltr:rotate-180" />
              </Link>
            </li>
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/?cat=${c.slug}#shop`} onClick={closeMenu} className="flex min-h-12 items-center justify-between">
                  {pick(c.name_ar, c.name_en)}
                  <ChevronLeft className="size-4 text-muted ltr:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/wishlist" onClick={closeMenu} className="mt-4 flex min-h-12 items-center justify-between border border-line px-3 font-semibold">
            <span className="flex items-center gap-2">
              <Heart className="size-4 text-accent" />
              {t.nav.wishlist}
            </span>
            {wishlist.items.length > 0 && <span className="text-sm tabular-nums text-muted">{wishlist.items.length}</span>}
          </Link>
          {recent.length > 0 && (
            <>
              <p className="mb-2 mt-6 text-xs font-semibold text-muted">{t.order.recent}</p>
              <ul className="divide-y divide-line border border-line">
                {recent.map((o) => (
                  <li key={o.code}>
                    <Link href={o.href} onClick={closeMenu} className="flex min-h-11 items-center gap-2 px-3 text-sm font-semibold hover:bg-mist">
                      <Package className="size-4 text-accent" />
                      <bdi className="tabular-nums">{o.code}</bdi>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="mb-2 mt-6 text-xs font-semibold text-muted">{t.nav.settings}</p>
          <LanguageChoice />
          <div className="mt-3 flex items-center justify-between border border-line px-3 py-1.5">
            <span className="text-sm text-muted">{t.currency.label}</span>
            <CurrencyToggle tone="light" />
          </div>
        </nav>
      </Sheet>

    </header>
  );
}
