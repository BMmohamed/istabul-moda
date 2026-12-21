"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { Plus } from "lucide-react";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { QuantityStepper } from "@/components/product/VariantPicker";
import { REGION_SUGGESTIONS } from "@/data/regions";
import { cartKey, MAX_QTY } from "@/lib/pricing";
import { checkoutFormSchema, fieldErrors, type CheckoutField, type CheckoutForm } from "@/lib/schemas/order";
import { ProductPickerSheet, type DraftLine } from "./ProductPickerSheet";
import type { Order } from "./OrderView";

export type SaveResult =
  | { kind: "saved"; order: Order; whatsapp: string | null; changes: string[] }
  | { kind: "locked"; order: Order | null; contact: string | null };

function toDraft(order: Order): DraftLine[] {
  return order.items.map((l) => ({
    key: cartKey(l.product_id, l.color_name_ar, l.size_label_ar),
    product_id: l.product_id,
    slug: l.slug,
    name_ar: l.name_ar,
    name_en: l.name_en,
    image: l.image,
    color_name_ar: l.color_name_ar,
    color_name_en: l.color_name_en,
    size_label_ar: l.size_label_ar,
    size_label_en: l.size_label_en,
    quantity: l.quantity,
    unit_price: Number(l.unit_price),
  }));
}

export function OrderEditor({
  order,
  token,
  onDone,
  onDiscard,
}: {
  order: Order;
  token: string;
  onDone: (r: SaveResult) => void;
  onDiscard: () => void;
}) {
  const { t, pick, money, locale } = usePrefs();
  const toast = useToast();
  const original = useMemo(() => toDraft(order), [order]);
  const [lines, setLines] = useState<DraftLine[]>(original);
  const [form, setForm] = useState<CheckoutForm>({
    // Name and address arrive partly hidden: start empty (shown as placeholders) —
    // empty means "keep the current value"; the server fills it in.
    customer_name: "",
    region_or_city: order.city,
    address: "",
    notes: order.notes ?? "",
  });
  const [errors, setErrors] = useState<Partial<Record<CheckoutField, true>>>({});
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const total = lines.reduce((n, l) => n + l.unit_price * l.quantity, 0);
  const onlyOne = lines.length <= 1;

  const setQty = (key: string, q: number) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, quantity: q } : l)));
  const remove = (key: string) => {
    if (onlyOne) {
      setMessage(t.order.minOneItem);
      return;
    }
    setLines((ls) => ls.filter((l) => l.key !== key));
    setUnavailable((u) => u.filter((k) => k !== key));
  };
  const add = (line: DraftLine) => {
    setLines((ls) => {
      const existing = ls.find((l) => l.key === line.key);
      if (existing) return ls.map((l) => (l.key === line.key ? { ...l, quantity: Math.min(MAX_QTY, l.quantity + line.quantity) } : l));
      return [...ls, line];
    });
    setMessage(null);
    toast(t.order.pickerAdded);
  };
  const update = (field: CheckoutField, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const unchanged =
    JSON.stringify(lines.map((l) => [l.key, l.quantity])) === JSON.stringify(original.map((l) => [l.key, l.quantity])) &&
    form.customer_name.trim() === "" &&
    form.region_or_city.trim() === order.city &&
    form.address.trim() === "" &&
    form.notes.trim() === (order.notes ?? "");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (unchanged) {
      setMessage(t.order.noChanges);
      return;
    }
    const parsed = checkoutFormSchema.safeParse({
      ...form,
      customer_name: form.customer_name.trim() || "keep",
      address: form.address.trim() || "keep current",
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.invoice_code)}/update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          customer_name: form.customer_name.trim(),
          address: form.address.trim(),
          token,
          items: lines.map((l) => ({
            product_id: l.product_id,
            color_name_ar: l.color_name_ar,
            size_label_ar: l.size_label_ar,
            quantity: l.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        onDone({ kind: "saved", order: data.order, whatsapp: data.whatsapp_url ?? null, changes: data.changes ?? [] });
      } else if (data.code === "locked") {
        onDone({ kind: "locked", order: data.order ?? null, contact: data.contact_url ?? null });
      } else if (data.code === "stock") {
        setUnavailable(data.unavailable ?? []);
        setMessage(t.checkout.errors.stock);
      } else {
        setMessage(t.order.saveError);
      }
    } catch {
      setMessage(t.order.saveError);
    } finally {
      setSaving(false);
    }
  };

  const inputCls = (bad: boolean) =>
    `min-h-11 w-full border bg-card px-3 py-2 text-sm outline-none focus:border-ink ${bad ? "border-red-600" : "border-line"}`;

  return (
    <form onSubmit={save} noValidate className="mt-6 space-y-5">
      <h2 className="text-lg font-bold">{t.order.editTitle}</h2>

      {/* Items */}
      <div>
        <p className="text-sm font-bold">{t.order.items}</p>
        <ul className="mt-2 grid grid-cols-1 gap-2">
          {lines.map((l) => {
            const bad = unavailable.includes(l.key);
            const meta = [pick(l.color_name_ar, l.color_name_en), l.size_label_ar ? `${t.product.size} ${pick(l.size_label_ar, l.size_label_en)}` : null]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={l.key} className={`flex items-center gap-3 border bg-surface p-2.5 ${bad ? "border-red-600" : "border-line"}`}>
                <div className="relative h-15 w-12 shrink-0 overflow-hidden bg-product">
                  {l.image && <Image src={l.image} alt="" fill sizes="48px" className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{pick(l.name_ar, l.name_en)}</p>
                  {meta && <p className="truncate text-xs text-muted">{meta}</p>}
                  <p className="text-xs text-muted tabular-nums">{money(l.unit_price)}</p>
                  {bad && <p className="mt-0.5 text-xs font-semibold text-red-700">{t.order.unavailable}</p>}
                </div>
                <QuantityStepper size="sm" value={l.quantity} onChange={(q) => setQty(l.key, q)} onRemove={onlyOne ? undefined : () => remove(l.key)} />
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 border border-dashed border-ink/40 bg-card text-sm font-semibold hover:border-ink"
        >
          <Plus className="size-4" />
          {t.order.addItem}
        </button>
        {onlyOne && <p className="mt-1.5 text-xs text-muted">{t.order.minOneItem}</p>}
      </div>

      {/* Delivery */}
      <fieldset className="space-y-3">
        <legend className="text-sm font-bold">{t.order.delivery}</legend>
        <p className="text-xs text-muted">{t.order.keepHint}</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t.checkout.name} error={errors.customer_name && t.checkout.errors.name}>
            <input value={form.customer_name} onChange={(e) => update("customer_name", e.target.value)} placeholder={order.customer_name} autoComplete="name" dir="auto" aria-invalid={!!errors.customer_name} className={inputCls(!!errors.customer_name)} />
          </Field>
          <Field label={t.checkout.region} error={errors.region_or_city && t.checkout.errors.region}>
            <input value={form.region_or_city} onChange={(e) => update("region_or_city", e.target.value)} list="order-region-suggestions" dir="auto" aria-invalid={!!errors.region_or_city} className={inputCls(!!errors.region_or_city)} />
            <datalist id="order-region-suggestions">
              {REGION_SUGGESTIONS.map((r) => (
                <option key={r.ar} value={locale === "en" ? r.en : r.ar} />
              ))}
            </datalist>
          </Field>
        </div>
        <Field label={t.checkout.address} error={errors.address && t.checkout.errors.address}>
          <input value={form.address} onChange={(e) => update("address", e.target.value)} placeholder={order.address ?? ""} autoComplete="street-address" dir="auto" aria-invalid={!!errors.address} className={inputCls(!!errors.address)} />
        </Field>
        <Field label={t.checkout.notes} error={errors.notes && t.checkout.errors.notes}>
          <textarea value={form.notes} onChange={(e) => update("notes", e.target.value)} rows={2} dir="auto" className={`${inputCls(!!errors.notes)} resize-none`} />
        </Field>
      </fieldset>

      {/* Total + actions */}
      <div className="border-t border-line pt-3">
        <div className="flex items-baseline justify-between">
          <span className="text-muted">{t.order.estimatedTotal}</span>
          <span className="text-xl font-bold tabular-nums">{money(total)}</span>
        </div>
        <p className="mt-0.5 text-[11px] text-muted">{t.order.estimateNote}</p>
        {message && (
          <p role="alert" className="mt-2 text-sm font-semibold text-red-700">
            {message}
          </p>
        )}
        <div className="mt-3 grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
          <button type="submit" disabled={saving} className="flex min-h-12 items-center justify-center border border-accent bg-ink px-4 text-sm font-bold text-white hover:bg-ink-soft disabled:opacity-70">
            {saving ? t.order.saving : t.order.save}
          </button>
          <button type="button" onClick={onDiscard} disabled={saving} className="min-h-12 border border-line bg-card px-4 text-sm font-semibold hover:border-ink">
            {t.order.cancelEdit}
          </button>
        </div>
      </div>

      <ProductPickerSheet open={pickerOpen} onClose={() => setPickerOpen(false)} onAdd={add} />
    </form>
  );
}

function Field({ label, error, children }: { label: string; error?: string | false; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-semibold">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-700">{error}</span>}
    </label>
  );
}
