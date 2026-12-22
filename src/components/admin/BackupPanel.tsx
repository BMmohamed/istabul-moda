"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileJson, FileSpreadsheet, HardDrive, ShieldCheck, Upload } from "lucide-react";
import { Section, Toggle, btnOutline, btnPrimary, useAdminT } from "./ui";

type Counts = { categories: number; products: number; orders: number };
type Status = { kind: "ok" | "error"; text: string; issues?: string[] } | null;

export function BackupPanel() {
  const t = useAdminT();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; data: unknown } | null>(null);
  const [includeOrders, setIncludeOrders] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const call = async (dryRun: boolean) => {
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backup: file.data, include_orders: includeOrders, dry_run: dryRun }),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; counts?: Counts; issues?: string[] } | null;
      if (!res.ok || !body?.ok || !body.counts) {
        setStatus({ kind: "error", text: t.backup.invalid, issues: body?.issues });
        setChecked(false);
        return;
      }
      const c = body.counts;
      setStatus({ kind: "ok", text: dryRun ? t.backup.valid(c.categories, c.products, c.orders) : t.backup.done(c.categories, c.products, c.orders) });
      setChecked(dryRun);
      if (!dryRun) router.refresh();
    } catch {
      setStatus({ kind: "error", text: t.common.error });
    } finally {
      setBusy(false);
    }
  };

  const pick = async (f: File | undefined) => {
    setStatus(null);
    setChecked(false);
    if (!f) return setFile(null);
    try {
      setFile({ name: f.name, data: JSON.parse(await f.text()) });
    } catch {
      setFile(null);
      setStatus({ kind: "error", text: t.backup.invalid, issues: ["not JSON"] });
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t.backup.title}</h1>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Section title={t.backup.export}>
          <p className="text-sm text-muted">{t.backup.exportHint}</p>
          <a href="/api/admin/backup/export" className={btnPrimary} download>
            <FileJson className="size-4" />
            {t.backup.export}
          </a>
          <p className="border-t border-line pt-4 text-sm text-muted">{t.backup.csvHint}</p>
          <a href="/api/admin/backup/products-csv" className={btnOutline} download>
            <FileSpreadsheet className="size-4" />
            {t.backup.csv}
          </a>
        </Section>

        <Section title={t.backup.restore}>
          <p className="text-sm text-muted">{t.backup.restoreHint}</p>
          <input ref={input} type="file" accept="application/json,.json" hidden onChange={(e) => pick(e.target.files?.[0])} />
          <button type="button" onClick={() => input.current?.click()} className={`${btnOutline} w-full`}>
            <Upload className="size-4" />
            {file ? file.name : t.backup.choose}
          </button>
          <Toggle label={t.backup.includeOrders} checked={includeOrders} onChange={(v) => (setIncludeOrders(v), setChecked(false))} />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={!file || busy} onClick={() => call(true)} className={btnOutline}>
              <ShieldCheck className="size-4" />
              {t.backup.check}
            </button>
            <button
              type="button"
              disabled={!file || !checked || busy}
              onClick={() => window.confirm(t.backup.confirm) && call(false)}
              className={btnPrimary}
            >
              <Download className="size-4 rotate-180" />
              {t.backup.run}
            </button>
          </div>
          {status && (
            <div
              role="status"
              className={`border px-3 py-2 text-sm ${status.kind === "ok" ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"}`}
            >
              <p className="font-semibold">{status.text}</p>
              {status.issues && (
                <ul className="mt-1 list-inside list-disc font-latin text-xs" dir="ltr">
                  {status.issues.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Section>
      </div>

      <Section title={t.backup.local}>
        <div className="flex items-start gap-3">
          <HardDrive className="mt-0.5 size-5 shrink-0 text-accent" />
          <p className="text-sm text-muted">{t.backup.localHint}</p>
        </div>
        <pre dir="ltr" className="overflow-x-auto border border-line bg-ink px-3 py-2 font-latin text-xs text-white">
          npm run backup
        </pre>
      </Section>
    </div>
  );
}
