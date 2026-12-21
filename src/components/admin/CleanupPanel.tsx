"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelStalePending, purgeCancelledOrders } from "@/app/admin/actions";
import { useToast } from "@/components/providers/ToastProvider";
import { btnDanger, btnOutline, inputCls, useAdminT } from "./ui";

export function CleanupPanel({ staleCount, staleDays }: { staleCount: number; staleDays: number }) {
  const t = useAdminT();
  const toast = useToast();
  const router = useRouter();
  const [days, setDays] = useState(staleDays);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; count?: number }>, confirmText: string) => {
    if (!window.confirm(confirmText)) return;
    start(async () => {
      const res = await fn();
      toast(res.ok ? t.dash.cleaned(res.count ?? 0) : t.common.error);
      router.refresh();
    });
  };

  return (
    <section className="border border-line bg-card">
      <h2 className="border-b border-line px-4 py-3 font-bold">{t.dash.cleanup}</h2>
      <div className="space-y-3 p-4">
        <p className="text-sm text-muted">{t.dash.stale(staleCount, staleDays)}</p>
        <div className="flex gap-2">
          <input
            type="number"
            min={1}
            max={365}
            value={days}
            onChange={(e) => setDays(Math.max(1, Math.min(365, Number(e.target.value) || 1)))}
            className={`${inputCls} w-20 tabular-nums`}
            aria-label={t.dash.days}
          />
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => cancelStalePending(days), t.dash.cancelStaleConfirm(days))}
            className={`${btnOutline} flex-1`}
          >
            {t.dash.cancelStale}
          </button>
        </div>
        <button type="button" disabled={pending} onClick={() => run(purgeCancelledOrders, t.dash.purgeConfirm)} className={`${btnDanger} w-full`}>
          {t.dash.purge}
        </button>
      </div>
    </section>
  );
}
