"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, X } from "lucide-react";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useWishlist } from "@/components/providers/WishlistProvider";

export function WishlistView() {
  const { items, hydrated, remove } = useWishlist();
  const { t, pick, money } = usePrefs();

  return (
    <section className="mx-auto min-h-[50svh] max-w-7xl px-4 py-6 md:py-10">
      <div className="mb-5 flex items-end justify-between gap-4">
        <h1 className="text-2xl font-bold">{t.wishlist.title}</h1>
        {hydrated && items.length > 0 && <span className="text-xs tabular-nums text-muted">{t.grid.count(items.length)}</span>}
      </div>

      {!hydrated ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4" aria-hidden>
          {[0, 1].map((i) => (
            <div key={i} className="aspect-[4/5] animate-pulse bg-product" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 border border-line bg-card px-6 py-14 text-center">
          <Heart className="size-10 text-line" strokeWidth={1.5} />
          <p className="font-semibold">{t.wishlist.empty}</p>
          <p className="text-sm text-muted">{t.wishlist.emptyHint}</p>
          <Link href="/#shop" className="mt-4 inline-flex min-h-11 items-center border border-ink px-6 text-sm font-semibold hover:bg-ink hover:text-white">
            {t.wishlist.browse}
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-x-4 lg:grid-cols-4">
          {items.map((item) => {
            const name = pick(item.name_ar, item.name_en);
            return (
              <li key={item.productId} className="min-w-0">
                <div className="relative aspect-[4/5] overflow-hidden bg-product">
                  <Link href={`/product/${item.slug}`} className="absolute inset-0 z-0" aria-label={name}>
                    {item.image && <Image src={item.image} alt="" fill sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw" className="object-cover" />}
                  </Link>
                  <button
                    type="button"
                    onClick={() => remove(item.productId)}
                    aria-label={`${t.wishlist.remove}: ${name}`}
                    className="absolute end-1 top-1 z-10 grid size-10 place-items-center"
                  >
                    <span className="grid size-8 place-items-center border border-line bg-card text-ink hover:bg-ink hover:text-white">
                      <X className="size-4" />
                    </span>
                  </button>
                </div>
                <p className="mt-2.5 truncate text-sm font-semibold">{name}</p>
                <p className="text-sm tabular-nums text-muted">{money(item.base_price)}</p>
                <Link href={`/product/${item.slug}`} className="mt-2 inline-flex min-h-10 w-full items-center justify-center border border-ink text-sm font-semibold hover:bg-ink hover:text-white">
                  {t.wishlist.view}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
