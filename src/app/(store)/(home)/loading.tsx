/**
 * Homepage-only skeleton (route group `(home)` keeps it off /order, /wishlist and
 * /product/[slug] so unknown slugs still return a real 404).
 */
export default function HomeLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading… / جارٍ التحميل…</span>
      <div className="h-[min(72svh,640px)] min-h-[420px] animate-pulse bg-ink md:h-[560px]" />
      <div className="border-b border-line bg-card">
        <div className="mx-auto flex max-w-7xl gap-3 overflow-hidden px-4 py-3 md:justify-center md:py-5">
          {Array.from({ length: 7 }).map((_, i) => (
            <span key={i} className="aspect-[3/4] w-26 shrink-0 animate-pulse bg-product md:w-36" />
          ))}
        </div>
      </div>
      <section className="mx-auto max-w-7xl px-4 py-6 md:py-10">
        <div className="mb-4 h-6 w-40 animate-pulse bg-mist" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i}>
              <div className="aspect-[4/5] animate-pulse bg-product" />
              <div className="mt-2 h-4 w-3/4 animate-pulse bg-mist" />
              <div className="mt-1.5 h-3 w-1/3 animate-pulse bg-mist" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
