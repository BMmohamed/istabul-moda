"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { usePersistentState } from "@/lib/local-store";
import type { WishlistItem } from "@/types/store";

const WISHLIST_KEY = "im_wishlist_v2";

function isWishlist(v: unknown): v is WishlistItem[] {
  return (
    Array.isArray(v) &&
    v.every((i) => i && typeof i === "object" && typeof (i as WishlistItem).productId === "string" && typeof (i as WishlistItem).slug === "string")
  );
}

interface WishlistValue {
  items: WishlistItem[];
  hydrated: boolean;
  has: (productId: string) => boolean;
  /** Returns true when the product is now in the wishlist. */
  toggle: (item: Omit<WishlistItem, "addedAt">) => boolean;
  remove: (productId: string) => void;
}

const WishlistContext = createContext<WishlistValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems, hydrated] = usePersistentState<WishlistItem[]>(WISHLIST_KEY, [], isWishlist);

  const has = useCallback((id: string) => items.some((i) => i.productId === id), [items]);

  const toggle = useCallback(
    (item: Omit<WishlistItem, "addedAt">) => {
      const exists = items.some((i) => i.productId === item.productId);
      setItems((list) =>
        exists ? list.filter((i) => i.productId !== item.productId) : [{ ...item, addedAt: Date.now() }, ...list.filter((i) => i.productId !== item.productId)],
      );
      return !exists;
    },
    [items, setItems],
  );

  const remove = useCallback((id: string) => setItems((list) => list.filter((i) => i.productId !== id)), [setItems]);

  const value = useMemo(() => ({ items, hydrated, has, toggle, remove }), [items, hydrated, has, toggle, remove]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used inside <WishlistProvider>");
  return ctx;
}
