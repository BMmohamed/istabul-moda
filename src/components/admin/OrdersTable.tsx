"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, ExternalLink, Eye, ShieldCheck } from "lucide-react";
import { updateOrderStatus } from "@/app/admin/actions";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Sheet } from "@/components/ui/Sheet";
import { formatMoney } from "@/lib/currency";
import type { AdminOrder } from "@/lib/admin/data";
import type { OrderStatus } from "@/lib/orders";
import { STATUS_TONE, StatusPill, btnOutline, inputCls, useAdminT } from "./ui";

export type AdminOrderView = AdminOrder & { verifiedMessage: string; trackingUrl: string };

const fmtDate = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale === "ar" ? "ar-SY-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

/** Normalise a chat line for comparison (WhatsApp strips/changes invisible chars and spacing). */
const norm = (s: string) =>
  s
    .replace(/[\u200E\u200F\u2066-\u2069\uFE0F*_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();

export function OrdersTable({ orders }: { orders: AdminOrderView[] }) {
  const t = useAdminT();
  const { locale } = usePrefs();
  const [openId, setOpenId] = useState<string | null>(null);
  const [statusOverride, setStatusOverride] = useState<Record<string, OrderStatus>>({});
  const open = orders.find((o) => o.id === openId) ?? null;

  if (!orders.length) return <p className="border border-line bg-card p-6 text-center text-sm text-muted">{t.orders.empty}</p>;

  return (
    <>
      <ul className="divide-y divide-line border border-line bg-card">
        {orders.map((o) => {
          const status = statusOverride[o.id] ?? o.status;
          return (
            <li key={o.id} className="grid grid-cols-1 gap-3 p-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto_auto] md:items-center md:px-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-latin text-base font-bold tabular-nums" dir="ltr">
                    {o.invoice_code}
                  </span>
                  {o.customer_edited_at && (
                    <StatusPill tone="gold">
                      <ShieldCheck className="size-3" />
                      {t.orders.editedBadge}
                    </StatusPill>
                  )}
                </div>
                <p className="truncate text-sm">
                  {o.customer_name} <span className="text-muted">· {o.city}</span>
                </p>
                <p className="text-xs text-muted tabular-nums">{fmtDate(o.created_at, locale)}</p>
              </div>
              <div className="text-sm">
                <p className="font-bold tabular-nums">{formatMoney(o.total_base, o.primary_currency, locale)}</p>
                <p className="text-xs text-muted">{t.orders.items(o.items.reduce((n, l) => n + l.quantity, 0))}</p>
              </div>
              <StatusStepper id={o.id} code={o.invoice_code} value={status} onChanged={(s) => setStatusOverride((m) => ({ ...m, [o.id]: s }))} />
              <button type="button" onClick={() => setOpenId(o.id)} className={btnOutline}>
                <Eye className="size-4" />
                {t.orders.details}
              </button>
            </li>
          );
        })}
      </ul>
      <Sheet open={!!open} onClose={() => setOpenId(null)} side="responsive" title={open ? `${t.orders.details} — ${open.invoice_code}` : t.orders.details}>
        {open && <OrderDetails order={open} status={statusOverride[open.id] ?? open.status} />}
      </Sheet>
    </>
  );
}

/** pending → confirmed → shipping → delivered. (Legacy «arrived» orders are treated as «shipping».) */
const FLOW: OrderStatus[] = ["pending", "confirmed", "shipped", "delivered"];

/** Colour of the button that moves the order to its NEXT step. */
const NEXT_BTN: Partial<Record<OrderStatus, string>> = {
  pending: "border-accent bg-accent text-white hover:bg-accent/90",
  confirmed: "border-amber-600 bg-amber-600 text-white hover:bg-amber-700",
  shipped: "border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800",
};

function StatusStepper({ id, code, value, onChanged }: { id: string; code: string; value: OrderStatus; onChanged: (s: OrderStatus) => void }) {
  const t = useAdminT();
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();

  const step: OrderStatus = value === "arrived" ? "shipped" : value;
  const idx = FLOW.indexOf(step);
  const next = idx >= 0 && idx < FLOW.length - 1 ? FLOW[idx + 1] : null;
  const prev = value === "cancelled" ? "pending" : idx > 0 ? FLOW[idx - 1] : null;
  const canCancel = value !== "cancelled" && value !== "delivered";

  const go = (s: OrderStatus) =>
    start(async () => {
      const res = await updateOrderStatus(id, s);
      if (res.ok) {
        onChanged(s);
        toast(t.orders.statusUpdated);
        router.refresh();
      } else toast(t.common.error);
    });

  const link = "min-h-9 px-1 text-xs font-semibold underline underline-offset-4 disabled:opacity-50";

  return (
    <div className={`flex flex-col gap-1.5 md:w-60 ${pending ? "opacity-60" : ""}`}>
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted">{t.orders.status}:</span>
        <StatusPill tone={STATUS_TONE[value]}>{t.status[value]}</StatusPill>
      </div>
      {next ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => go(next)}
          className={`flex min-h-11 items-center justify-center gap-2 border px-3 text-sm font-bold ${NEXT_BTN[step]}`}
        >
          <Check className="size-4" />
          {t.orders.nextStep[step as keyof typeof t.orders.nextStep]}
        </button>
      ) : value === "delivered" ? (
        <p className="flex min-h-11 items-center justify-center gap-2 border border-emerald-300 bg-emerald-50 px-3 text-sm font-bold text-emerald-800">
          <Check className="size-4" />
          {t.orders.completed}
        </p>
      ) : null}
      <div className="flex items-center justify-between gap-2">
        {prev ? (
          <button type="button" disabled={pending} onClick={() => go(prev)} className={`${link} text-muted`}>
            {t.orders.undo}
          </button>
        ) : (
          <span />
        )}
        {canCancel && (
          <button
            type="button"
            disabled={pending}
            onClick={() => window.confirm(t.orders.cancelConfirm(code)) && go("cancelled")}
            className={`${link} text-red-700`}
          >
            {t.orders.cancelOrder}
          </button>
        )}
      </div>
    </div>
  );
}

function OrderDetails({ order: o, status }: { order: AdminOrderView; status: OrderStatus }) {
  const t = useAdminT();
  const { locale } = usePrefs();
  const toast = useToast();
  const [pasted, setPasted] = useState("");
  const [compared, setCompared] = useState(false);
  const money = (v: number) => formatMoney(v, o.primary_currency, locale);

  const verifiedSet = useMemo(() => new Set(o.verifiedMessage.split("\n").map(norm).filter(Boolean)), [o.verifiedMessage]);
  const pastedLines = pasted.split("\n");
  const mismatches = compared ? pastedLines.filter((l) => norm(l) && !verifiedSet.has(norm(l))).length : 0;

  return (
    <div className="space-y-5 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill tone={STATUS_TONE[status]}>{t.status[status]}</StatusPill>
        {o.customer_edited_at && <StatusPill tone="gold">{t.orders.editedBadge}</StatusPill>}
      </div>

      <dl className="divide-y divide-line border border-line text-sm">
        {[
          [t.orders.customer, o.customer_name],
          [t.orders.city, o.city],
          [t.orders.address, o.address],
          o.notes ? [t.orders.notes, o.notes] : null,
          [t.orders.date, fmtDate(o.created_at, locale)],
          o.customer_edited_at ? [t.orders.editedAt, fmtDate(o.customer_edited_at, locale)] : null,
          o.display_currency !== o.primary_currency ? [t.orders.rate, `1 ${o.primary_currency} = ${o.exchange_rate_snapshot} ${o.display_currency}`] : null,
        ]
          .filter((r): r is [string, string] => !!r)
          .map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 px-3 py-2">
              <dt className="shrink-0 text-muted">{k}</dt>
              <dd className="min-w-0 text-end font-semibold break-words">{v}</dd>
            </div>
          ))}
      </dl>

      <div>
        <h3 className="mb-2 text-sm font-bold">{t.orders.lines}</h3>
        <ul className="space-y-2">
          {o.items.map((l, i) => (
            <li key={i} className="flex items-center gap-3 border border-line bg-surface p-2">
              {l.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={l.image} alt="" width={48} height={60} className="h-[60px] w-12 shrink-0 bg-product object-cover" />
              ) : (
                <span className="h-[60px] w-12 shrink-0 bg-product" />
              )}
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-semibold">{l.name_ar}</p>
                <p className="text-xs text-muted">
                  {[l.color_name_ar, l.size_label_ar, l.sku].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="text-end text-sm tabular-nums">
                <p className="text-muted">
                  {l.quantity} × {money(Number(l.unit_price))}
                </p>
                <p className="font-bold">{money(Number(l.line_total))}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex justify-between border-t border-line pt-3 text-sm">
          <span className="text-muted">{t.orders.total}</span>
          <span className="text-end font-bold tabular-nums">
            {money(o.total_base)}
            {o.total_secondary != null && o.display_currency !== o.primary_currency && (
              <span className="block text-xs font-semibold text-muted">≈ {formatMoney(o.total_secondary, o.display_currency, locale)}</span>
            )}
          </span>
        </div>
      </div>

      <a href={o.trackingUrl} target="_blank" rel="noreferrer" className={`${btnOutline} w-full`}>
        <ExternalLink className="size-4" />
        {t.orders.trackLink}
      </a>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-bold">
            <ShieldCheck className="size-4 text-accent" />
            {t.orders.verified}
          </h3>
          <button
            type="button"
            className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-accent"
            onClick={() => navigator.clipboard?.writeText(o.verifiedMessage).then(() => toast(t.orders.copied))}
          >
            <Copy className="size-3.5" />
            {t.orders.copy}
          </button>
        </div>
        <p className="text-xs text-muted">{t.orders.verifiedHint}</p>
        <pre dir="rtl" className="max-h-72 overflow-auto whitespace-pre-wrap border border-line bg-mist p-3 font-arabic text-xs leading-relaxed">
          {o.verifiedMessage}
        </pre>
      </div>

      <div className="space-y-2">
        <label htmlFor={`paste-${o.id}`} className="block text-sm font-bold">
          {t.orders.paste}
        </label>
        <textarea
          id={`paste-${o.id}`}
          dir="rtl"
          rows={5}
          value={pasted}
          onChange={(e) => {
            setPasted(e.target.value);
            setCompared(false);
          }}
          className={`${inputCls} py-2 text-xs`}
        />
        <button type="button" disabled={!pasted.trim()} onClick={() => setCompared(true)} className={`${btnOutline} w-full`}>
          <Check className="size-4" />
          {t.orders.compare}
        </button>
        {compared && (
          <div className={`border p-3 text-sm font-semibold ${mismatches ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-300 bg-emerald-50 text-emerald-800"}`} role="status">
            {mismatches ? t.orders.mismatch(mismatches) : t.orders.match}
            {mismatches > 0 && (
              <ul dir="rtl" className="mt-2 space-y-0.5 font-normal">
                {pastedLines
                  .filter((l) => norm(l))
                  .map((l, i) => (
                    <li key={i} className={verifiedSet.has(norm(l)) ? "text-muted" : "bg-red-100 px-1 text-red-800"}>
                      {l}
                    </li>
                  ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
