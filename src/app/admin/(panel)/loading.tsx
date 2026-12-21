/** Instant feedback while an admin section loads (nav stays visible from the layout). */
export default function AdminLoading() {
  return (
    <div aria-busy="true" className="space-y-4">
      <span className="sr-only">Loading… / جارٍ التحميل…</span>
      <div className="h-8 w-48 animate-pulse bg-mist" />
      <div className="h-14 animate-pulse border border-line bg-card" />
      <div className="divide-y divide-line border border-line bg-card">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 p-3">
            <span className="h-[60px] w-12 shrink-0 animate-pulse bg-product" />
            <span className="flex-1 space-y-2">
              <span className="block h-4 w-1/2 animate-pulse bg-mist" />
              <span className="block h-3 w-1/3 animate-pulse bg-mist" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
