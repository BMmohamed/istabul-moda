import { headers } from "next/headers";
import { Search } from "lucide-react";
import { OrdersTable, type AdminOrderView } from "@/components/admin/OrdersTable";
import { Pager } from "@/components/admin/Pager";
import { inputCls } from "@/components/admin/ui";
import { listAdminOrders, parseAdminOrderQuery } from "@/lib/admin/data";
import { adminContext } from "@/lib/admin/t";
import { toMessageLine } from "@/lib/orders";
import { requireAdmin } from "@/lib/supabase/auth-server";
import { buildCreateOrderMessage } from "@/lib/whatsapp";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const query = parseAdminOrderQuery(await searchParams);
  const { sb } = await requireAdmin();
  const [{ at, settings }, result, h] = await Promise.all([adminContext(), listAdminOrders(sb, query), headers()]);

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000"}`;

  // The "server-verified" message is rebuilt from the immutable DB snapshot, so the
  // merchant can compare it with what arrived on WhatsApp (catches edited messages).
  const orders: AdminOrderView[] = result.items.map((o) => {
    const trackingUrl = `${origin}/order/${encodeURIComponent(o.invoice_code)}?token=${encodeURIComponent(o.edit_token)}`;
    const showSecondary = o.display_currency !== o.primary_currency && o.total_secondary != null;
    return {
      ...o,
      trackingUrl,
      verifiedMessage: buildCreateOrderMessage({
        storeName: settings.store_name_ar,
        invoiceCode: o.invoice_code,
        customerName: o.customer_name,
        region: o.city,
        address: o.address,
        notes: o.notes,
        lines: o.items.map(toMessageLine),
        baseCurrency: o.primary_currency,
        totalBase: o.total_base,
        displayCurrency: showSecondary ? o.display_currency : o.primary_currency,
        totalDisplay: showSecondary ? (o.total_secondary as number) : o.total_base,
        customerLocale: o.locale,
        trackingUrl,
      }),
    };
  });

  const statuses = ["pending", "confirmed", "shipped", "arrived", "delivered", "cancelled"] as const;
  const params = { q: query.q, status: query.status, edited: query.edited ? "1" : undefined };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-bold">{at.orders.title}</h1>
        <p className="text-sm text-muted tabular-nums">{at.common.results(result.total)}</p>
      </div>

      <form method="get" className="grid grid-cols-1 gap-2 border border-line bg-card p-3 sm:grid-cols-[1fr_auto_auto_auto]">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={query.q} placeholder={at.orders.search} className={`${inputCls} ps-9`} />
        </div>
        <select name="status" defaultValue={query.status ?? ""} className={inputCls} aria-label={at.orders.status}>
          <option value="">{at.common.all}</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {at.status[s]}
            </option>
          ))}
        </select>
        <label className="flex min-h-11 items-center gap-2 px-1 text-sm">
          <input type="checkbox" name="edited" value="1" defaultChecked={query.edited} className="size-5 accent-[var(--color-ink)]" />
          {at.orders.editedOnly}
        </label>
        <button type="submit" className="min-h-11 border border-accent bg-ink px-4 text-sm font-semibold text-white">
          {at.common.search}
        </button>
      </form>

      <OrdersTable orders={orders} />
      <Pager t={at} basePath="/admin/orders" params={params} page={result.page} pages={result.pages} />
    </div>
  );
}
