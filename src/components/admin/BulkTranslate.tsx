"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { getUntranslatedIds } from "@/app/admin/actions";
import { useToast } from "@/components/providers/ToastProvider";
import { btnOutline, useAdminT } from "./ui";

const BATCH = 5;

/** Bulk Auto-Translate: loops over untranslated product ids in batches of 5 with a progress bar. */
export function BulkTranslate({ available }: { available: boolean }) {
  const t = useAdminT();
  const toast = useToast();
  const router = useRouter();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const run = async () => {
    const res = await getUntranslatedIds();
    if (!res.ok) return toast(t.common.error);
    if (!res.ids.length) return toast(t.products.bulkNone);

    const total = res.ids.length;
    let done = 0;
    let failed = 0;
    setProgress({ done, total });
    for (let i = 0; i < total; i += BATCH) {
      const ids = res.ids.slice(i, i + BATCH);
      try {
        const r = await fetch("/api/admin/translate/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
        if (r.status === 503) {
          toast(t.editor.translateUnavailable);
          setProgress(null);
          return;
        }
        const body = (await r.json().catch(() => null)) as { ok?: boolean; failed?: string[] } | null;
        if (!r.ok || !body?.ok) failed += ids.length;
        else failed += body.failed?.length ?? 0;
      } catch {
        failed += ids.length;
      }
      done = Math.min(total, i + BATCH);
      setProgress({ done, total });
    }
    toast(t.products.bulkDone(total - failed, failed));
    setProgress(null);
    router.refresh();
  };

  if (progress) {
    const pct = Math.round((progress.done / progress.total) * 100);
    return (
      <div className="flex min-h-11 min-w-56 flex-col justify-center gap-1 border border-line bg-card px-3" role="status" aria-live="polite">
        <span className="text-xs font-semibold tabular-nums">{t.products.bulkRunning(progress.done, progress.total)}</span>
        <span className="block h-1.5 w-full bg-mist">
          <span className="block h-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={run}
      disabled={!available}
      title={available ? undefined : t.editor.translateUnavailable}
      className={btnOutline}
    >
      <Languages className="size-4" />
      {t.products.bulkTranslate}
    </button>
  );
}
