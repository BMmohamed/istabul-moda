"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, Heart, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/providers/CartProvider";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { useWishlist } from "@/components/providers/WishlistProvider";
import type { WishlistItem } from "@/types/store";
import { CountBadge } from "@/components/ui/CountBadge";
import { BrandMark } from "./Header";

const iconBtn = "relative grid size-10 shrink-0 place-items-center text-white hover:text-accent-sky";

/** Minimal PDP header: back · brand · wishlist + bag. */
export function ProductHeader({ wish }: { wish: Omit<WishlistItem, "addedAt"> }) {
  const router = useRouter();
  const { t } = usePrefs();
  const wishlist = useWishlist();
  const { count, openDrawer } = useCart();
  const toast = useToast();
  const liked = wishlist.has(wish.productId);

  const back = () => {
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) router.back();
    else router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink">
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-0.5 px-1.5 sm:px-4">
        <div className="flex w-20 items-center">
          <button type="button" onClick={back} className={iconBtn} aria-label={t.product.back}>
            {/* arrow points toward the start edge (right in RTL) */}
            <ArrowRight className="size-6 ltr:rotate-180" />
          </button>
        </div>
        <BrandMark />
        <div className="flex w-20 items-center justify-end">
          <button
            type="button"
            className={iconBtn}
            aria-pressed={liked}
            aria-label={liked ? t.grid.removeFromWishlist : t.grid.addToWishlist}
            onClick={() => toast(wishlist.toggle(wish) ? t.toast.wishAdded : t.toast.wishRemoved)}
          >
            <Heart className={`size-6 ${liked ? "fill-white" : ""}`} strokeWidth={1.75} />
          </button>
          <button type="button" className={iconBtn} onClick={openDrawer} aria-label={t.nav.cart}>
            <ShoppingBag className="size-6" />
            {count > 0 && <CountBadge n={count} />}
          </button>
        </div>
      </div>
    </header>
  );
}
