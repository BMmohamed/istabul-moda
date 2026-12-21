"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, MessageSquareText, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/providers/CartProvider";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { QuantityStepper } from "@/components/product/VariantPicker";
import { Sheet } from "@/components/ui/Sheet";
import { REGION_SUGGESTIONS } from "@/data/regions";
import { usePersistentState } from "@/lib/local-store";
import { rememberOrder } from "@/lib/order-tokens";
import { checkoutFormSchema, fieldErrors, type CheckoutField, type CheckoutForm } from "@/lib/schemas/order";
import type { CartItem } from "@/types/store";

const FORM_KEY = "im_checkout_v1";
const EMPTY_FORM: CheckoutForm = { customer_name: "", region_or_city: "", address: "", notes: "" };
const isForm = (v: unknown): v is CheckoutForm => !!v && typeof v === "object" && typeof (v as CheckoutForm).customer_name === "string";

type ApiResult =
  | { ok: true; whatsapp_url: string; total_display: string; invoice_code: string; edit_token: string }
  | { ok: false; code: "validation" | "stock" | "no_whatsapp" | "server"; unavailable?: string[] };

type Phase = { kind: "cart" } | { kind: "ready"; url: string; total: string; code: string; trackHref: string };

export function CartDrawer() {
  const cart = useCart();
  const { t, money, locale, currency } = usePrefs();
  const [form, setForm] = usePersistentState<CheckoutForm>(FORM_KEY, EMPTY_FORM, isForm);
  const [errors, setErrors] = useState<Partial<Record<CheckoutField, true>>>({});
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: "cart" });

  const close = () => {
    cart.closeDrawer();
    if (phase.kind === "ready") setTimeout(() => setPhase({ kind: "cart" }), 300);
  };

  const update = (field: CheckoutField, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const parsed = checkoutFormSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          display_currency: currency,
          locale,
          items: cart.items.map((i) => ({
            product_id: i.productId,
            color_name_ar: i.color?.name_ar ?? null,
            size_label_ar: i.size?.label_ar ?? null,
            quantity: i.quantity,
          })),
        }),
      });
      const data = (await res.json()) as ApiResult;
      if (data.ok) {
        rememberOrder(data.invoice_code, data.edit_token);
        cart.clear();
        setUnavailable([]);
        setPhase({
          kind: "ready",
          url: data.whatsapp_url,
          total: data.total_display,
          code: data.invoice_code,
          trackHref: `/order/${encodeURIComponent(data.invoice_code)}?token=${encodeURIComponent(data.edit_token)}`,
        });
      } else if (data.code === "stock") {
        setUnavailable(data.unavailable ?? []);
        setSubmitError(t.checkout.errors.stock);
      } else {
        setSubmitError(data.code === "no_whatsapp" ? t.checkout.errors.noWhatsapp : t.checkout.errors.generic);
      }
    } catch {
      setSubmitError(t.checkout.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  const empty = cart.items.length === 0;

  const footer =
    phase.kind === "cart" && !empty ? (
      <div className="border-t border-line bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="flex items-baseline justify-between">
          <span className="text-muted">{t.checkout.total}</span>
          <span className="text-2xl font-bold tabular-nums">{money(cart.subtotal)}</span>
        </div>
        <p className="mt-0.5 text-[11px] text-muted">{t.checkout.estimateNote}</p>
        {submitError && (
          <p role="alert" className="mt-2 text-sm font-semibold text-red-700">
            {submitError}
          </p>
        )}
        <button
          type="submit"
          form="checkout-form"
          disabled={submitting}
          className="mt-3 flex min-h-13 w-full items-center justify-center gap-2 border border-accent bg-ink px-4 py-3.5 text-base font-bold text-white hover:bg-ink-soft disabled:opacity-70"
        >
          <MessageSquareText className="size-5" />
          {submitting ? t.checkout.submitting : t.checkout.submit}
        </button>
      </div>
    ) : null;

  return (
    <Sheet
      open={cart.drawerOpen}
      onClose={close}
      side="responsive"
      title={t.cart.title}
      icon={<ShoppingBag className="size-5 text-accent" />}
      footer={footer}
    >
      {phase.kind === "ready" ? (
        <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <CheckCircle2 className="size-12 text-accent" strokeWidth={1.5} />
          <p className="text-xl font-bold">{t.checkout.readyTitle}</p>
          <p className="text-sm text-muted">{t.checkout.readyText}</p>
          <p className="mt-1 border border-line bg-card px-3 py-1.5 text-sm">
            {t.checkout.orderNumber}: <bdi className="font-bold tabular-nums">{phase.code}</bdi>
          </p>
          <p className="text-sm">
            {t.checkout.confirmedTotal}: <span className="font-bold tabular-nums">{phase.total}</span>
          </p>
          {/* A real link tap opens WhatsApp reliably on iOS Safari (no async popup). */}
          <a
            href={phase.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 border border-accent bg-ink px-4 text-sm font-bold text-white hover:bg-ink-soft"
          >
            <MessageSquareText className="size-5" />
            {t.checkout.sendWhatsapp}
          </a>
          <Link
            href={phase.trackHref}
            onClick={close}
            className="flex min-h-11 w-full items-center justify-center border border-line bg-card px-4 text-sm font-semibold hover:border-ink"
          >
            {t.checkout.trackOrder}
          </Link>
          <button type="button" onClick={close} className="min-h-11 text-sm font-semibold text-muted underline underline-offset-4">
            {t.checkout.done}
          </button>
        </div>
      ) : empty ? (
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <ShoppingBag className="size-10 text-line" strokeWidth={1.5} />
          <p className="font-semibold">{t.cart.empty}</p>
          <p className="text-sm text-muted">{t.cart.emptyHint}</p>
          <button type="button" onClick={close} className="mt-4 min-h-11 border border-ink px-6 text-sm font-semibold hover:bg-ink hover:text-white">
            {t.cart.continue}
          </button>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-3 px-4 py-4">
            {cart.items.map((item) => (
              <CartLine key={item.key} item={item} flagged={unavailable.includes(item.key)} onNavigate={close} />
            ))}
          </ul>

          <form id="checkout-form" noValidate onSubmit={submit} className="grid grid-cols-2 gap-x-3 gap-y-4 border-t border-line bg-surface px-4 py-5">
            <Field label={t.checkout.name} error={errors.customer_name && t.checkout.errors.name}>
              <input
                value={form.customer_name}
                onChange={(e) => update("customer_name", e.target.value)}
                placeholder={t.checkout.namePh}
                autoComplete="name"
                dir="auto"
                maxLength={80}
                aria-invalid={!!errors.customer_name}
                className={inputCls(!!errors.customer_name)}
              />
            </Field>
            <Field label={t.checkout.region} error={errors.region_or_city && t.checkout.errors.region}>
              <input
                value={form.region_or_city}
                onChange={(e) => update("region_or_city", e.target.value)}
                placeholder={t.checkout.regionPh}
                list="region-suggestions"
                dir="auto"
                autoComplete="address-level1"
                maxLength={60}
                aria-invalid={!!errors.region_or_city}
                className={inputCls(!!errors.region_or_city)}
              />
              <datalist id="region-suggestions">
                {REGION_SUGGESTIONS.map((r) => (
                  <option key={r.ar} value={locale === "en" ? r.en : r.ar} />
                ))}
              </datalist>
            </Field>
            <Field full label={t.checkout.address} error={errors.address && t.checkout.errors.address}>
              <input
                value={form.address}
                onChange={(e) => update("address", e.target.value)}
                placeholder={t.checkout.addressPh}
                autoComplete="street-address"
                dir="auto"
                maxLength={200}
                aria-invalid={!!errors.address}
                className={inputCls(!!errors.address)}
              />
            </Field>
            <Field full label={t.checkout.notes} error={errors.notes && t.checkout.errors.notes}>
              <textarea
                value={form.notes}
                onChange={(e) => update("notes", e.target.value)}
                placeholder={t.checkout.notesPh}
                rows={2}
                dir="auto"
                maxLength={300}
                className={`${inputCls(!!errors.notes)} resize-none py-3`}
              />
            </Field>
          </form>
        </>
      )}
    </Sheet>
  );
}

function CartLine({ item, flagged, onNavigate }: { item: CartItem; flagged: boolean; onNavigate: () => void }) {
  const cart = useCart();
  const { t, pick, money } = usePrefs();
  const meta = [
    item.color ? pick(item.color.name_ar, item.color.name_en) : null,
    item.size ? `${t.product.size} ${pick(item.size.label_ar, item.size.label_en)}` : null,
    money(item.unitPrice),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className={`flex items-center gap-3 border bg-surface p-3 ${flagged ? "border-red-300" : "border-line"}`}>
      <Link href={`/product/${item.slug}`} onClick={onNavigate} className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden bg-product">
        {item.image && <Image src={item.image} alt="" fill sizes="56px" className="object-cover" />}
      </Link>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{pick(item.name_ar, item.name_en)}</p>
        <p className="mt-0.5 truncate text-xs tabular-nums text-muted">{meta}</p>
      </div>
      <QuantityStepper size="sm" value={item.quantity} onChange={(n) => cart.setQuantity(item.key, n)} onRemove={() => cart.remove(item.key)} />
    </li>
  );
}

const inputCls = (invalid: boolean) =>
  `min-h-12 w-full border bg-card px-4 text-sm text-ink placeholder:text-muted/70 focus:border-accent ${invalid ? "border-red-400" : "border-line"}`;

function Field({ label, error, full = false, children }: { label: string; error?: string | false; full?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block min-w-0 ${full ? "col-span-2" : "col-span-2 min-[360px]:col-span-1"}`}>
      <span className="mb-1.5 block text-sm font-bold">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs font-semibold text-red-700">{error}</span>}
    </label>
  );
}
