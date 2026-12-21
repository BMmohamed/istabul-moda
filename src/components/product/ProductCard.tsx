"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, Plus } from "lucide-react";
import { useCart } from "@/components/providers/CartProvider";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { useWishlist } from "@/components/providers/WishlistProvider";
import type { ProductCardData } from "@/types/store";
import { useAddToCart } from "./useAddToCart";

const MAX_DOTS = 4;

export function ProductCard({ product, priority = false }: { product: ProductCardData; priority?: boolean }) {
  const { pick, money, t } = usePrefs();
  const [colorIdx, setColorIdx] = useState(0);
  const wishlist = useWishlist();
  const { openQuickAdd } = useCart();
  const addToCart = useAddToCart();
  const toast = useToast();
  const liked = wishlist.has(product.id);

  const name = pick(product.name_ar, product.name_en);
  const color = product.colors[colorIdx];
  const imageIndex = color?.image_index ?? 0;
  const image = product.images[imageIndex] ?? product.images[0];
  const href = `/product/${product.slug}`;
  const extraColors = product.colors.length - MAX_DOTS;

  const toggleWish = () => {
    const added = wishlist.toggle({
      productId: product.id,
      slug: product.slug,
      name_ar: product.name_ar,
      name_en: product.name_en,
      image: product.images[0] ?? null,
      base_price: product.base_price,
    });
    toast(added ? t.toast.wishAdded : t.toast.wishRemoved);
  };

  // Smart quick-add: no options → add instantly; otherwise open the picker sheet.
  const quickAdd = () => {
    if (product.colors.length === 0 && product.sizes.length === 0) addToCart(product, null, null);
    else openQuickAdd(product);
  };

  return (
    <article className="group min-w-0">
      <div className="relative aspect-[4/5] overflow-hidden bg-product">
        <Link href={href} className="absolute inset-0 z-0" tabIndex={-1} aria-hidden>
          {image && (
            <Image
              src={image}
              alt={color ? `${name} — ${pick(color.name_ar, color.name_en)}` : name}
              fill
              priority={priority}
              sizes="(min-width: 1280px) 300px, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          )}
        </Link>

        {!product.in_stock && (
          <span className="absolute start-2 top-2 z-10 bg-card/95 px-2 py-0.5 text-[11px] font-semibold text-muted">
            {t.grid.soldOut}
          </span>
        )}

        <button
          type="button"
          onClick={toggleWish}
          aria-pressed={liked}
          aria-label={liked ? t.grid.removeFromWishlist : t.grid.addToWishlist}
          className="absolute end-1 top-1 z-10 grid size-10 place-items-center text-ink"
        >
          <Heart className={`size-5 ${liked ? "fill-ink" : ""}`} strokeWidth={1.75} />
        </button>

        {product.in_stock && (
          <button
            type="button"
            onClick={quickAdd}
            aria-label={`${t.grid.quickAdd}: ${name}`}
            className="absolute bottom-1 end-1 z-10 grid size-10 place-items-center"
          >
            <span className="grid size-8 place-items-center border border-line bg-card text-ink transition-colors hover:bg-ink hover:text-white">
              <Plus className="size-4" />
            </span>
          </button>
        )}
      </div>

      <div className="pt-2.5">
        <h3 className="text-sm font-semibold">
          <Link href={href} className="block truncate underline-offset-4 hover:underline">
            {name}
          </Link>
        </h3>
        <p className="mt-0.5 flex items-baseline gap-2 text-sm tabular-nums text-muted">
          <span>{money(product.base_price)}</span>
          {product.compare_at_price && product.compare_at_price > product.base_price && (
            <s className="text-xs text-muted/70">{money(product.compare_at_price)}</s>
          )}
        </p>

        {product.colors.length > 0 && (
          <div className="mt-1.5 flex items-center gap-0.5" role="group" aria-label={t.grid.colors(product.colors.length)}>
            {product.colors.slice(0, MAX_DOTS).map((c, i) => {
              const active = i === colorIdx;
              return (
                <button
                  key={c.name_ar}
                  type="button"
                  onClick={() => setColorIdx(i)}
                  aria-pressed={active}
                  aria-label={pick(c.name_ar, c.name_en)}
                  title={pick(c.name_ar, c.name_en)}
                  className="grid size-6 place-items-center"
                >
                  <span
                    className={`block size-3.5 rounded-full border border-black/10 ${active ? "ring-1 ring-ink ring-offset-2" : ""} ${
                      c.in_stock ? "" : "opacity-40"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                </button>
              );
            })}
            {extraColors > 0 && <span className="ps-1 text-xs tabular-nums text-muted">+{extraColors}</span>}
          </div>
        )}
      </div>
    </article>
  );
}
