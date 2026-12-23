import Link from "next/link";
import { ChartNoAxesColumn, ChevronDown, ChevronRight, Plus, ShoppingBag } from "lucide-react";
import { CleanupPanel } from "@/components/admin/CleanupPanel";
import { STATUS_TONE } from "@/components/admin/styles";
import { StatusPill } from "@/components/admin/ui";
import { getDashboardStats, listAdminOrders } from "@/lib/admin/data";
import { adminContext } from "@/lib/admin/t";
import { formatMoney } from "@/lib/currency";
import { requireAdmin } from "@/lib/supabase/auth-server";

const STALE_DAYS = 7;

export default async function AdminDashboard() {
  const { sb } = await requireAdmin();
  const [{ at, locale, settings }, stats, recent] = await Promise.all([
    adminContext(),
    getDashboardStats(sb, STALE_DAYS),
    listAdminOrders(sb, { page: 1 }),
  ]);
  const money = (v: number) => formatMoney(v, settings.primary_currency, locale);

  const kpis = [
    { label: at.dash.ordersToday, value: String(stats.orders_today) },
    { label: at.dash.revenue30, value: money(stats.revenue_30d) },
    { label: at.dash.revenueTotal, value: money(stats.revenue_total) },
    { label: at.dash.products, value: String(stats.products_total), sub: at.dash.activeProducts(stats.products_active) },
  ];

  // Only what needs action; rows with nothing to do are not shown.
  const attention = [
    { label: at.dash.edited, count: stats.customer_edited, href: "/admin/orders?status=pending&edited=1" },
    { label: at.dash.staleShort(STALE_DAYS), count: stats.stale_pending, href: "/admin/orders?status=pending" },
    { label: at.dash.outOfStock, count: stats.products_out, href: "/admin/products?stock=out" },
    { label: at.dash.untranslated, count: stats.products_untranslated, href: "/admin/products?tr=missing" },
  ].filter((a) => a.count > 0);

  const statuses = ["pending", "confirmed", "shipped", "delivered", "cancelled"] as const;

  return (
    <div className="space-y-6">
      <h1 className="sr-only">{at.dash.title}</h1>

      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/admin/products/new"
          className="flex min-h-28 flex-col justify-between border border-accent bg-ink p-4 font-bold text-white hover:bg-ink-soft md:text-lg"
        >
          <Plus className="size-7 text-accent-sky" strokeWidth={1.75} />
          {at.products.new}
        </Link>
        <Link href="/admin/orders?status=pending" className="flex min-h-28 flex-col justify-between border border-line bg-card p-4 font-bold hover:border-accent md:text-lg">
          <span className="flex items-start justify-between">
            <ShoppingBag className="size-7 text-accent" strokeWidth={1.75} />
            <span className="text-3xl leading-none tabular-nums">{stats.pending}</span>
          </span>
          {at.dash.newOrders}
        </Link>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <section className="border border-line bg-card">
          <h2 className="border-b border-line px-4 py-3 font-bold">{at.dash.attention}</h2>
          {attention.length === 0 ? (
            <p className="p-4 text-sm text-muted">{at.dash.allGood}</p>
          ) : (
            <ul className="divide-y divide-line">
              {attention.map((a) => (
                <li key={a.label}>
                  <Link href={a.href} className="flex min-h-12 items-center gap-3 px-4 text-sm hover:bg-surface">
                    <span className="min-w-8 text-lg font-bold tabular-nums">{a.count}</span>
                    <span className="min-w-0 flex-1">{a.label}</span>
                    <ChevronRight className="size-4 text-muted rtl:rotate-180" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border border-line bg-card">
          <header className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-bold">{at.dash.recent}</h2>
            <Link href="/admin/orders" className="text-sm font-semibold text-accent">
              {at.common.all}
            </Link>
          </header>
          {recent.items.length === 0 ? (
            <p className="p-4 text-sm text-muted">{at.orders.empty}</p>
          ) : (
            <ul className="divide-y divide-line">
              {recent.items.slice(0, 5).map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders?q=${o.invoice_code}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{o.customer_name}</span>
                      <span className="block text-xs text-muted tabular-nums">
                        <span dir="ltr">{o.invoice_code}</span> · {formatMoney(o.total_base, o.primary_currency, locale)}
                      </span>
                    </span>
                    <StatusPill tone={STATUS_TONE[o.status]}>{at.status[o.status]}</StatusPill>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <details className="group border border-line bg-card">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm font-bold">
          <ChartNoAxesColumn className="size-4 text-accent" />
          {at.dash.stats}
          <ChevronDown className="ms-auto size-4 text-muted transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-4 border-t border-line p-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {kpis.map((k) => (
              <div key={k.label} className="min-w-0 border border-line p-3">
                <p className="text-xs font-semibold text-muted">{k.label}</p>
                <p className="mt-1 text-xl font-bold tabular-nums">{k.value}</p>
                {k.sub && <p className="text-xs text-muted">{k.sub}</p>}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <section className="border border-line bg-card">
              <h2 className="border-b border-line px-4 py-3 font-bold">{at.dash.byStatus}</h2>
              <ul className="divide-y divide-line">
                {statuses.map((s) => (
                  <li key={s}>
                    <Link href={`/admin/orders?status=${s}`} className="flex min-h-11 items-center justify-between px-4 text-sm hover:bg-surface">
                      <StatusPill tone={STATUS_TONE[s]}>{at.status[s]}</StatusPill>
                      <span className="font-bold tabular-nums">{stats[s]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            <CleanupPanel staleCount={stats.stale_pending} staleDays={STALE_DAYS} />
          </div>
        </div>
      </details>
    </div>
  );
}
