"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { usePersistentState } from "@/lib/local-store";
import { MAX_QTY } from "@/lib/pricing";
import type { CartItem, ProductCardData } from "@/types/store";

// v2: product ids became Supabase UUIDs in Phase 3 (v1 held mock ids like "p-101")
const CART_KEY = "im_cart_v2";

function isCart(v: unknown): v is CartItem[] {
  return (
    Array.isArray(v) &&
    v.every(
      (i) =>
        i &&
        typeof i === "object" &&
        typeof (i as CartItem).key === "string" &&
        typeof (i as CartItem).productId === "string" &&
        typeof (i as CartItem).quantity === "number" &&
        typeof (i as CartItem).unitPrice === "number",
    )
  );
}

interface CartValue {
  items: CartItem[];
  hydrated: boolean;
  count: number;
  /** Display-only estimate; the server computes the real total. */
  subtotal: number;
  add: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  quickAddProduct: ProductCardData | null;
  openQuickAdd: (product: ProductCardData) => void;
  closeQuickAdd: () => void;
}

const CartContext = createContext<CartValue | null>(null);

const clampQty = (n: number) => Math.max(1, Math.min(MAX_QTY, Math.round(n)));

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems, hydrated] = usePersistentState<CartItem[]>(CART_KEY, [], isCart);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickAddProduct, setQuickAddProduct] = useState<ProductCardData | null>(null);

  const add = useCallback(
    (item: Omit<CartItem, "quantity">, quantity = 1) => {
      setItems((list) => {
        const existing = list.find((i) => i.key === item.key);
        if (existing) {
          return list.map((i) => (i.key === item.key ? { ...i, ...item, quantity: clampQty(i.quantity + quantity) } : i));
        }
        return [...list, { ...item, quantity: clampQty(quantity) }];
      });
    },
    [setItems],
  );

  const setQuantity = useCallback(
    (key: string, quantity: number) => setItems((list) => list.map((i) => (i.key === key ? { ...i, quantity: clampQty(quantity) } : i))),
    [setItems],
  );
  const remove = useCallback((key: string) => setItems((list) => list.filter((i) => i.key !== key)), [setItems]);
  const clear = useCallback(() => setItems([]), [setItems]);
  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const openQuickAdd = useCallback((p: ProductCardData) => setQuickAddProduct(p), []);
  const closeQuickAdd = useCallback(() => setQuickAddProduct(null), []);

  const value = useMemo<CartValue>(
    () => ({
      items,
      hydrated,
      count: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: items.reduce((n, i) => n + i.unitPrice * i.quantity, 0),
      add,
      setQuantity,
      remove,
      clear,
      drawerOpen,
      openDrawer,
      closeDrawer,
      quickAddProduct,
      openQuickAdd,
      closeQuickAdd,
    }),
    [items, hydrated, add, setQuantity, remove, clear, drawerOpen, openDrawer, closeDrawer, quickAddProduct, openQuickAdd, closeQuickAdd],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
