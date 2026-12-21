"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { usePrefs } from "@/components/providers/PrefsProvider";

/**
 * Swipeable portrait gallery (CSS scroll-snap) + thumbnail row.
 * `index` is controlled by the parent so picking a color can jump to its image.
 */
export function Gallery({
  images,
  alt,
  index,
  onIndexChange,
}: {
  images: string[];
  alt: string;
  index: number;
  onIndexChange: (i: number) => void;
}) {
  const { t } = usePrefs();
  const track = useRef<HTMLDivElement>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  const currentIndex = () => {
    const el = track.current;
    if (!el || el.clientWidth === 0) return 0;
    // scrollLeft is negative in RTL — abs() works for both directions
    return Math.round(Math.abs(el.scrollLeft) / el.clientWidth);
  };

  // Parent changed the index (thumbnail / color pick) → scroll there.
  useEffect(() => {
    const el = track.current;
    if (!el || currentIndex() === index) return;
    const slide = el.children[index] as HTMLElement | undefined;
    slide?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
    const thumb = thumbs.current?.children[index] as HTMLElement | undefined;
    thumb?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  }, [index]);

  const onScroll = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const i = currentIndex();
      if (i !== index) onIndexChange(i);
    });
  };

  return (
    <div>
      <div
        ref={track}
        onScroll={onScroll}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain bg-product"
        aria-label={t.product.gallery}
        role="region"
      >
        {images.map((src, i) => (
          <div key={src} className="relative aspect-[4/5] w-full shrink-0 snap-start snap-always" aria-label={t.product.image(i + 1, images.length)}>
            <Image
              src={src}
              alt={i === 0 ? alt : ""}
              fill
              priority={i === 0}
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
        ))}
      </div>

      {images.length > 1 && (
        <div ref={thumbs} className="no-scrollbar mt-2 flex gap-2 overflow-x-auto px-4 md:px-0">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => onIndexChange(i)}
              aria-label={t.product.image(i + 1, images.length)}
              aria-current={i === index}
              className={`relative aspect-[4/5] w-[30%] shrink-0 overflow-hidden border-2 bg-product md:w-[18%] ${
                i === index ? "border-accent" : "border-transparent opacity-80 hover:opacity-100"
              }`}
            >
              <Image src={src} alt="" fill sizes="(min-width: 768px) 10vw, 30vw" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
