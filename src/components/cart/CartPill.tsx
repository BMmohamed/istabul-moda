"use client";

import { usePathname } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/components/providers/CartProvider";
import { usePrefs } from "@/components/providers/PrefsProvider";

/** Compact floating bag pill (hidden when empty and on product pages, which have their own bar). */
export function CartPill() {
  const { count, subtotal, hydrated, drawerOpen, openDrawer } = useCart();
  const { t, money } = usePrefs();
  const pathname = usePathname();
  if (!hydrated || count === 0 || pathname.startsWith("/product/")) return null;
  return (
    <button
      type="button"
      onClick={openDrawer}
      aria-expanded={drawerOpen}
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] end-4 z-30 flex min-h-12 items-center gap-2 rounded-full border border-accent bg-ink px-5 text-sm font-bold text-white shadow-float transition-transform hover:-translate-y-0.5"
    >
      <ShoppingBag className="size-4 text-accent-sky" />
      <span className="tabular-nums">{t.cart.pill(count, money(subtotal))}</span>
    </button>
  );
}
