import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AdminDict } from "@/i18n/admin";

/** Server-rendered pagination (URL-synced, keeps every other filter). */
export function Pager({
  t,
  basePath,
  params,
  page,
  pages,
}: {
  t: AdminDict;
  basePath: string;
  params: Record<string, string | undefined>;
  page: number;
  pages: number;
}) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1]));
    if (p > 1) sp.set("page", String(p));
    else sp.delete("page");
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const cls = "inline-flex min-h-11 items-center gap-1 border border-line bg-card px-3 text-sm font-semibold hover:bg-mist";
  return (
    <nav className="flex items-center justify-between gap-2 pt-4" aria-label="pagination">
      {page > 1 ? (
        <Link href={href(page - 1)} className={cls}>
          <ChevronRight className="size-4 ltr:rotate-180" />
          {t.common.prev}
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted tabular-nums">{t.common.page(page, pages)}</span>
      {page < pages ? (
        <Link href={href(page + 1)} className={cls}>
          {t.common.next}
          <ChevronLeft className="size-4 ltr:rotate-180" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
