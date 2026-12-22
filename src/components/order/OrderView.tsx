"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Lock, MessageSquareText, PackageCheck, PencilLine, XCircle } from "lucide-react";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { Sheet } from "@/components/ui/Sheet";
import { OrderEditor, type SaveResult } from "./OrderEditor";
import { formatMoney } from "@/lib/currency";
import { recallOrderToken, rememberOrder } from "@/lib/order-tokens";
import type { CurrencyCode } from "@/types/store";

interface Line {
  product_id: string;
  slug: string;
  name_ar: string;
  name_en: string | null;
  image: string | null;
  color_name_ar: string | null;
  color_name_en: string | null;
  size_label_ar: string | null;
  size_label_en: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
}

type Status = "pending" | "confirmed" | "shipped" | "arrived" | "delivered" | "cancelled";

export interface Order {
  invoice_code: string;
  status: Status;
  customer_name: string;
  city: string;
  address: string | null;
  address_masked: boolean;
  notes: string | null;
  items: Line[];
  primary_currency: CurrencyCode;
  display_currency: CurrencyCode;
  total_base: number;
  total_secondary: number | null;
  created_at: string;
}

type State =
  | { kind: "loading" }
  | { kind: "invalid" }
  | { kind: "limited"; minutes: number }
  | { kind: "error" }
  | { kind: "ok"; order: Order; contact: string | null; token: string };

type Notice =
  | { kind: "saved"; whatsapp: string | null; changes: string[] }
  | { kind: "cancelled"; whatsapp: string | null }
  | { kind: "locked" }
  | null;

const STEPS: Status[] = ["pending", "confirmed", "shipped", "delivered"];

export function OrderView({ code }: { code: string }) {
  const { t, locale, pick } = usePrefs();
  const params = useSearchParams();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(false);

  const load = useCallback(async () => {
    const token = params.get("token") || recallOrderToken(code);
    if (!token) {
      setState({ kind: "invalid" });
      return;
    }
    setState({ kind: "loading" });
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(code)}?token=${encodeURIComponent(token)}`, { cache: "no-store" });
      if (res.status === 404) return setState({ kind: "invalid" });
      if (res.status === 429) {
        const retry = Number(res.headers.get("Retry-After")) || 300;
        return setState({ kind: "limited", minutes: Math.max(1, Math.ceil(retry / 60)) });
      }
      const data = await res.json();
      if (!data.ok) return setState({ kind: "error" });
      rememberOrder(code, token);
      setState({ kind: "ok", order: data.order as Order, contact: data.contact_url ?? null, token });
    } catch {
      setState({ kind: "error" });
    }
  }, [code, params]);

  useEffect(() => {
    void load();
  }, [load]);

  const money = (v: number, c: CurrencyCode) => formatMoney(Number(v), c, locale);

  const onEditDone = (r: SaveResult) => {
    if (state.kind !== "ok") return;
    setEditing(false);
    if (r.kind === "saved") {
      setState({ ...state, order: r.order });
      setNotice({ kind: "saved", whatsapp: r.whatsapp, changes: r.changes });
    } else {
      setState({ ...state, order: r.order ?? state.order, contact: r.contact ?? state.contact });
      setNotice({ kind: "locked" });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelOrder = async () => {
    if (state.kind !== "ok") return;
    setCancelling(true);
    setCancelError(false);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(code)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: state.token }),
      });
      const data = await res.json();
      if (data.ok || data.code === "locked") {
        setState({ ...state, order: (data.order as Order) ?? state.order, contact: data.contact_url ?? state.contact });
        setNotice(data.ok ? { kind: "cancelled", whatsapp: data.whatsapp_url ?? null } : { kind: "locked" });
        setConfirmCancel(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setCancelError(true);
      }
    } catch {
      setCancelError(true);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-2xl px-4 py-6 md:py-10">
      <p className="eyebrow text-muted">ORDER TRACKING</p>
      <h1 className="mt-1 text-2xl font-bold">
        <bdi>{t.order.title(code)}</bdi>
      </h1>

      {state.kind === "loading" && (
        <div className="mt-6 space-y-3" aria-busy="true" aria-label={t.order.loading}>
          <div className="h-16 animate-pulse bg-mist" />
          <div className="h-40 animate-pulse bg-mist" />
        </div>
      )}

      {state.kind === "invalid" && (
        <div role="alert" className="mt-6 flex gap-3 border border-line bg-card p-4">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-accent" />
          <p className="text-sm leading-relaxed">{t.order.invalidLink}</p>
        </div>
      )}

      {state.kind === "limited" && (
        <div role="alert" className="mt-6 flex gap-3 border border-line bg-card p-4">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-accent" />
          <p className="text-sm leading-relaxed">{t.order.tooManyAttempts(state.minutes)}</p>
        </div>
      )}

      {state.kind === "error" && (
        <div role="alert" className="mt-6 border border-line bg-card p-4 text-sm">
          <p>{t.order.loadError}</p>
          <button type="button" onClick={() => void load()} className="mt-3 min-h-11 border border-ink px-4 font-semibold">
            {t.order.retry}
          </button>
        </div>
      )}

      {state.kind === "ok" && (
        <>
          {notice && <NoticeBanner notice={notice} order={state.order} contact={state.contact} />}
          {editing && state.order.status === "pending" ? (
            <OrderEditor order={state.order} token={state.token} onDone={onEditDone} onDiscard={() => setEditing(false)} />
          ) : (
            <>
              {state.order.status === "pending" && (
                <div className="mt-6 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNotice(null);
                      setEditing(true);
                    }}
                    className="flex min-h-12 items-center justify-center gap-1.5 border border-accent bg-ink px-3 text-sm font-bold text-white hover:bg-ink-soft"
                  >
                    <PencilLine className="size-4" />
                    {t.order.edit}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="flex min-h-12 items-center justify-center gap-1.5 border border-line bg-card px-3 text-sm font-semibold text-red-700 hover:border-red-700"
                  >
                    <XCircle className="size-4" />
                    {t.order.cancelOrder}
                  </button>
                </div>
              )}
              <OrderDetails order={state.order} contact={state.contact} money={money} pick={pick} />
            </>
          )}
          <Sheet open={confirmCancel} onClose={() => !cancelling && setConfirmCancel(false)} side="bottom" title={t.order.cancelConfirmTitle}>
            <div className="mx-auto max-w-md space-y-4 px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <p className="text-sm leading-relaxed">{t.order.cancelConfirmText(code)}</p>
              {cancelError && (
                <p role="alert" className="text-sm font-semibold text-red-700">
                  {t.order.saveError}
                </p>
              )}
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => void cancelOrder()}
                  disabled={cancelling}
                  className="min-h-12 border border-red-700 bg-red-700 px-4 text-sm font-bold text-white disabled:opacity-70"
                >
                  {cancelling ? t.order.cancelling : t.order.cancelConfirm}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancel(false)}
                  disabled={cancelling}
                  className="min-h-12 border border-line bg-card px-4 text-sm font-semibold"
                >
                  {t.order.keepOrder}
                </button>
              </div>
            </div>
          </Sheet>
        </>
      )}

      <Link href="/" className="mt-8 inline-flex min-h-11 items-center text-sm font-semibold text-muted underline underline-offset-4">
        {t.order.backToShop}
      </Link>
    </section>
  );
}

function OrderDetails({
  order,
  contact,
  money,
  pick,
}: {
  order: Order;
  contact: string | null;
  money: (v: number, c: CurrencyCode) => string;
  pick: (ar: string | null | undefined, en: string | null | undefined) => string;
}) {
  const { t, locale } = usePrefs();
  const cancelled = order.status === "cancelled";
  const reached = STEPS.indexOf(order.status === "arrived" ? "shipped" : order.status);
  const date = new Intl.DateTimeFormat(locale === "ar" ? "ar-SY-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(order.created_at),
  );

  return (
    <div className="mt-6 space-y-5">
      {/* Status */}
      <div className="border border-line bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted">{t.order.status}</span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              cancelled ? "border-red-300 text-red-700" : "border-accent text-accent"
            }`}
          >
            <PackageCheck className="size-3.5" />
            {t.order.statuses[order.status]}
          </span>
        </div>
        {!cancelled && (
          <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label={t.order.status}>
            {STEPS.map((s, i) => (
              <li key={s} className="min-w-0">
                <div className={`h-1 ${i <= reached ? "bg-ink" : "bg-line"}`} />
                <p className={`mt-1.5 text-[11px] leading-tight break-words ${i <= reached ? "font-semibold text-ink" : "text-muted"}`}>{t.order.statuses[s]}</p>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-3 text-xs text-muted">
          {t.order.placedOn}: <span className="tabular-nums">{date}</span>
        </p>
      </div>

      {/* Items */}
      <div>
        <h2 className="text-base font-bold">{t.order.items}</h2>
        <ul className="mt-2 grid grid-cols-1 gap-2">
          {order.items.map((l, i) => {
            const meta = [pick(l.color_name_ar, l.color_name_en), l.size_label_ar ? `${t.product.size} ${pick(l.size_label_ar, l.size_label_en)}` : null]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={i} className="flex items-center gap-3 border border-line bg-surface p-2.5">
                <div className="relative h-15 w-12 shrink-0 overflow-hidden bg-product">
                  {l.image && <Image src={l.image} alt="" fill sizes="48px" className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/product/${l.slug}`} className="block truncate text-sm font-bold hover:underline">
                    {pick(l.name_ar, l.name_en)}
                  </Link>
                  {meta && <p className="truncate text-xs text-muted">{meta}</p>}
                </div>
                <div className="shrink-0 text-end text-xs tabular-nums">
                  <p className="text-muted">
                    {l.quantity} × {money(l.unit_price, order.primary_currency)}
                  </p>
                  <p className="font-bold">{money(l.line_total, order.primary_currency)}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
          <span className="text-muted">{t.order.total}</span>
          <span className="text-end">
            <span className="block text-xl font-bold tabular-nums">{money(order.total_base, order.primary_currency)}</span>
            {order.total_secondary != null && order.display_currency !== order.primary_currency && (
              <span className="block text-xs text-muted tabular-nums">
                ≈ {money(order.total_secondary, order.display_currency)} · {t.order.lockedRate}
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Delivery */}
      <div className="border border-line bg-card">
        <h2 className="border-b border-line px-4 py-3 text-base font-bold">{t.order.delivery}</h2>
        <dl className="divide-y divide-line text-sm">
          <Row label={t.order.name} value={order.customer_name} />
          <Row label={t.order.region} value={order.city} />
          <Row label={t.order.address} value={order.address_masked ? t.order.addressHidden : (order.address ?? "")} muted={order.address_masked} />
          {order.notes && <Row label={t.order.notes} value={order.notes} />}
        </dl>
      </div>

      {contact && (
        <a
          href={contact}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-12 w-full items-center justify-center gap-2 border border-accent bg-ink px-4 text-sm font-bold text-white hover:bg-ink-soft"
        >
          <MessageSquareText className="size-5" />
          {t.order.contact}
        </a>
      )}
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-2.5">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className={`min-w-0 text-end font-semibold [overflow-wrap:anywhere] ${muted ? "text-muted" : ""}`} dir="auto">
        {value}
      </dd>
    </div>
  );
}

/** Result banner after save / cancel / lock — WhatsApp actions are real links (iOS-safe). */
function NoticeBanner({ notice, order, contact }: { notice: NonNullable<Notice>; order: Order; contact: string | null }) {
  const { t } = usePrefs();
  const btn = "mt-3 flex min-h-12 w-full items-center justify-center gap-2 border border-accent bg-ink px-4 text-sm font-bold text-white hover:bg-ink-soft";

  if (notice.kind === "locked") {
    return (
      <div role="status" className="mt-6 border border-line bg-mist p-4">
        <p className="flex items-center gap-2 font-bold">
          <Lock className="size-4 text-accent" />
          {t.order.lockedTitle}
        </p>
        <p className="mt-1 text-sm text-muted">{t.order.lockedText(t.order.statuses[order.status])}</p>
        {contact && (
          <a href={contact} target="_blank" rel="noopener noreferrer" className={btn}>
            <MessageSquareText className="size-5" />
            {t.order.contact}
          </a>
        )}
      </div>
    );
  }

  const saved = notice.kind === "saved";
  return (
    <div role="status" className="mt-6 border border-accent bg-card p-4">
      <p className="flex items-center gap-2 font-bold">
        <CheckCircle2 className="size-5 text-accent" />
        {saved ? t.order.saved : t.order.cancelled}
      </p>
      <p className="mt-1 text-sm text-muted">{saved ? t.order.savedText : t.order.cancelledText}</p>
      {saved && (
        <ul className="mt-2 space-y-0.5 text-xs text-muted" dir="rtl" lang="ar">
          {notice.changes.length ? notice.changes.map((c, i) => <li key={i}>{c}</li>) : <li>{t.order.unchangedSummary}</li>}
        </ul>
      )}
      {notice.whatsapp && (
        <a href={notice.whatsapp} target="_blank" rel="noopener noreferrer" className={btn}>
          <MessageSquareText className="size-5" />
          {saved ? t.order.sendUpdate : t.order.notifyCancel}
        </a>
      )}
    </div>
  );
}
