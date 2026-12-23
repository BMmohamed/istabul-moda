import { headers } from "next/headers";
import Link from "next/link";
import { Search } from "lucide-react";
import { OrdersTable, type AdminOrderView } from "@/components/admin/OrdersTable";
import { Pager } from "@/components/admin/Pager";
import { btnOutline, inputCls } from "@/components/admin/styles";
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

  const statuses = ["pending", "confirmed", "shipped", "delivered", "cancelled"] as const;
  const params = { q: query.q, status: query.status, edited: query.edited ? "1" : undefined };
  const chip = (label: string, active: boolean, filter: Record<string, string>) => ({
    label,
    active,
    href: `/admin/orders?${new URLSearchParams({ ...(query.q ? { q: query.q } : {}), ...filter })}`,
  });
  const chips = [
    chip(at.common.all, !query.status && !query.edited, {}),
    ...statuses.map((s) => chip(at.status[s], query.status === s && !query.edited, { status: s })),
    chip(at.orders.editedBadge, !!query.edited, { edited: "1" }),
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">
        {at.orders.title} <span className="text-base font-semibold text-muted tabular-nums">({result.total})</span>
      </h1>

      <form method="get" className="flex gap-2">
        {query.status && <input type="hidden" name="status" value={query.status} />}
        {query.edited && <input type="hidden" name="edited" value="1" />}
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={query.q} placeholder={at.orders.search} className={`${inputCls} ps-9`} />
        </div>
        <button type="submit" className={btnOutline}>
          {at.common.search}
        </button>
      </form>

      <nav aria-label={at.orders.status} className="-mx-4 md:mx-0">
        <ul className="no-scrollbar flex gap-2 overflow-x-auto px-4 md:px-0">
          {chips.map((c) => (
            <li key={c.label} className="shrink-0">
              <Link
                href={c.href}
                aria-current={c.active ? "page" : undefined}
                className={`flex min-h-11 items-center border px-4 text-sm font-semibold whitespace-nowrap ${
                  c.active ? "border-ink bg-ink text-white" : "border-line bg-card text-muted hover:text-ink"
                }`}
              >
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <OrdersTable orders={orders} />
      <Pager t={at} basePath="/admin/orders" params={params} page={result.page} pages={result.pages} />
    </div>
  );
}
