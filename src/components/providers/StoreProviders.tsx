"use client";

import { usePathname } from "next/navigation";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CartPill } from "@/components/cart/CartPill";
import { QuickAddModal } from "@/components/product/QuickAddModal";
import { CartProvider } from "./CartProvider";
import { ToastProvider } from "./ToastProvider";
import { WishlistProvider } from "./WishlistProvider";

/** Client state shared by every storefront page + the global overlays (one instance each). */
export function StoreProviders({ children }: { children: React.ReactNode }) {
  // The admin dashboard shares the root layout but never shows shopper overlays.
  const isAdmin = usePathname()?.startsWith("/admin") ?? false;
  return (
    <ToastProvider>
      <WishlistProvider>
        <CartProvider>
          {children}
          {!isAdmin && (
            <>
              <CartPill />
              <CartDrawer />
              <QuickAddModal />
            </>
          )}
        </CartProvider>
      </WishlistProvider>
    </ToastProvider>
  );
}
