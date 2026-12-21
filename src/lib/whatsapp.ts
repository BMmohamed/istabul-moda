import { formatMoney } from "@/lib/currency";
import type { CurrencyCode } from "@/types/store";

/*
 * WhatsApp message templates. Every emoji is a JS Unicode escape (\u{...}) so the
 * source never contains raw emoji bytes that could turn into "�" on some devices.
 * Messages are written in Arabic for the merchant regardless of the shopper's locale.
 *
 * Three templates: Create («طلب جديد — IST-XXXX»), Update («تعديل على الطلب — IST-XXXX»
 * with a server-computed change summary) and Cancel («إلغاء الطلب — IST-XXXX»).
 */

const E = {
  bags: "\u{1F6CD}\u{FE0F}",
  person: "\u{1F464}",
  pin: "\u{1F4CD}",
  house: "\u{1F3E0}",
  memo: "\u{1F4DD}",
  box: "\u{1F4E6}",
  money: "\u{1F4B0}",
  globe: "\u{1F310}",
  pencil: "\u{270F}\u{FE0F}",
  cross: "\u{274C}",
  link: "\u{1F517}",
  plus: "\u{2795}",
  minus: "\u{2796}",
  arrows: "\u{1F504}",
} as const;

const RULE = "\u2501".repeat(14);

/** Plain money for chat text: no bidi isolate marks (some WhatsApp builds render U+2066/U+2069 as boxes). */
const chatMoney = (v: number, c: CurrencyCode) => formatMoney(v, c, "ar").replace(/[\u2066-\u2069]/g, "");

export interface MessageLine {
  name_ar: string;
  color_ar?: string | null;
  size_ar?: string | null;
  quantity: number;
  unit_base: number;
  line_base: number;
}

export interface CreateMessageInput {
  storeName: string;
  invoiceCode?: string | null;
  customerName: string;
  region: string;
  address: string;
  notes?: string | null;
  lines: MessageLine[];
  baseCurrency: CurrencyCode;
  totalBase: number;
  displayCurrency: CurrencyCode;
  totalDisplay: number;
  customerLocale: "ar" | "en";
  trackingUrl?: string | null;
}

export function buildCreateOrderMessage(o: CreateMessageInput): string {
  const money = (v: number, c: CurrencyCode = o.baseCurrency) => chatMoney(v, c);
  const title = o.invoiceCode ? `طلب جديد \u2014 ${o.invoiceCode}` : `طلب جديد \u2014 ${o.storeName}`;

  const lines: string[] = [`${E.bags} *${title}*`, RULE];
  lines.push(`${E.person} الاسم: ${o.customerName}`);
  lines.push(`${E.pin} المحافظة: ${o.region}`);
  lines.push(`${E.house} العنوان: ${o.address}`);
  if (o.notes) lines.push(`${E.memo} ملاحظات: ${o.notes}`);
  if (o.customerLocale === "en") lines.push(`${E.globe} لغة العميل: English`);
  lines.push(RULE, `${E.box} *القطع:*`);

  o.lines.forEach((l, i) => {
    lines.push(`${i + 1}) ${l.name_ar}`);
    const variant = [l.color_ar ? `اللون: ${l.color_ar}` : null, l.size_ar ? `القياس: ${l.size_ar}` : null].filter(Boolean).join(" \u00B7 ");
    if (variant) lines.push(`   ${variant}`);
    lines.push(`   ${l.quantity} \u00D7 ${money(l.unit_base)} = ${money(l.line_base)}`);
  });

  lines.push(RULE, `${E.money} *الإجمالي: ${money(o.totalBase)}*`);
  if (o.displayCurrency !== o.baseCurrency) lines.push(`   (\u2248 ${money(o.totalDisplay, o.displayCurrency)})`);
  if (o.trackingUrl) lines.push("", `${E.link} رابط متابعة الطلب: ${o.trackingUrl}`);
  return lines.join("\n");
}

const variantOf = (l: Pick<MessageLine, "color_ar" | "size_ar">) =>
  [l.color_ar, l.size_ar].filter(Boolean).join(" \u00B7 ");

const lineKey = (l: MessageLine) => `${l.name_ar}__${l.color_ar ?? ""}__${l.size_ar ?? ""}`;

/** Human-readable diff between two order snapshots (computed on the server). */
export function summarizeChanges(before: MessageLine[], after: MessageLine[]): string[] {
  const prev = new Map(before.map((l) => [lineKey(l), l]));
  const next = new Map(after.map((l) => [lineKey(l), l]));
  const out: string[] = [];
  for (const [k, l] of next) {
    const label = [l.name_ar, variantOf(l)].filter(Boolean).join(" \u2014 ");
    const old = prev.get(k);
    if (!old) out.push(`${E.plus} إضافة: ${label} \u00D7 ${l.quantity}`);
    else if (old.quantity !== l.quantity) out.push(`${E.arrows} تعديل الكمية: ${label} (${old.quantity} \u2190 ${l.quantity})`);
  }
  for (const [k, l] of prev) {
    if (!next.has(k)) out.push(`${E.minus} حذف: ${[l.name_ar, variantOf(l)].filter(Boolean).join(" \u2014 ")}`);
  }
  return out;
}

export interface UpdateMessageInput extends Omit<CreateMessageInput, "invoiceCode"> {
  invoiceCode: string;
  changes: string[];
  deliveryChanged: boolean;
}

export function buildUpdateOrderMessage(o: UpdateMessageInput): string {
  const body = buildCreateOrderMessage({ ...o, trackingUrl: null }).split("\n").slice(1); // reuse body, new title
  const lines: string[] = [`${E.pencil} *تعديل على الطلب \u2014 ${o.invoiceCode}*`];
  if (o.changes.length || o.deliveryChanged) {
    lines.push(RULE, "*التغييرات:*", ...o.changes);
    if (o.deliveryChanged) lines.push(`${E.house} تم تحديث بيانات التوصيل`);
  }
  lines.push(...body);
  if (o.trackingUrl) lines.push("", `${E.link} رابط متابعة الطلب: ${o.trackingUrl}`);
  return lines.join("\n");
}

export function buildCancelOrderMessage(o: { invoiceCode: string; customerName: string; totalBase: number; baseCurrency: CurrencyCode }): string {
  return [
    `${E.cross} *إلغاء الطلب \u2014 ${o.invoiceCode}*`,
    RULE,
    `${E.person} الاسم: ${o.customerName}`,
    `${E.money} قيمة الطلب الملغى: ${chatMoney(o.totalBase, o.baseCurrency)}`,
    "",
    "قامت الزبونة بإلغاء الطلب من صفحة المتابعة.",
  ].join("\n");
}
