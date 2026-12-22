import Link from "next/link";
import { CleanupPanel } from "@/components/admin/CleanupPanel";
import { STATUS_TONE, StatusPill } from "@/components/admin/ui";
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
    { label: at.dash.ordersToday, value: String(stats.orders_today), href: "/admin/orders" },
    { label: at.dash.pending, value: String(stats.pending), href: "/admin/orders?status=pending" },
    { label: at.dash.edited, value: String(stats.customer_edited), href: "/admin/orders?status=pending&edited=1", gold: stats.customer_edited > 0 },
    { label: at.dash.revenue30, value: money(stats.revenue_30d) },
    { label: at.dash.products, value: String(stats.products_total), sub: at.dash.activeProducts(stats.products_active), href: "/admin/products" },
    { label: at.dash.outOfStock, value: String(stats.products_out), href: "/admin/products?stock=out" },
    { label: at.dash.untranslated, value: String(stats.products_untranslated), href: "/admin/products?tr=missing" },
    { label: at.dash.revenueTotal, value: money(stats.revenue_total) },
  ];

  const statuses = ["pending", "confirmed", "shipped", "arrived", "delivered", "cancelled"] as const;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{at.dash.title}</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map((k) => {
          const body = (
            <>
              <p className="text-xs font-semibold text-muted">{k.label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{k.value}</p>
              {k.sub && <p className="text-xs text-muted">{k.sub}</p>}
            </>
          );
          const cls = `block min-w-0 border bg-card p-4 ${k.gold ? "border-gold bg-gold-pale" : "border-line"}`;
          return k.href ? (
            <Link key={k.label} href={k.href} className={`${cls} hover:border-accent`}>
              {body}
            </Link>
          ) : (
            <div key={k.label} className={cls}>
              {body}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="border border-line bg-card lg:col-span-2">
          <header className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-bold">{at.dash.recent}</h2>
            <Link href="/admin/orders" className="text-sm font-semibold text-accent">
              {at.nav.orders}
            </Link>
          </header>
          {recent.items.length === 0 ? (
            <p className="p-4 text-sm text-muted">{at.orders.empty}</p>
          ) : (
            <ul className="divide-y divide-line">
              {recent.items.slice(0, 8).map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders?q=${o.invoice_code}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-surface">
                    <span className="font-latin font-bold tabular-nums" dir="ltr">
                      {o.invoice_code}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm">{o.customer_name}</span>
                    {o.customer_edited_at && o.status === "pending" && <StatusPill tone="gold">{at.orders.editedBadge}</StatusPill>}
                    <StatusPill tone={STATUS_TONE[o.status]}>{at.status[o.status]}</StatusPill>
                    <span className="text-sm font-semibold tabular-nums">{formatMoney(o.total_base, o.primary_currency, locale)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="border border-line bg-card">
            <h2 className="border-b border-line px-4 py-3 font-bold">{at.dash.byStatus}</h2>
            <ul className="divide-y divide-line">
              {statuses.map((s) => (
                <li key={s}>
                  <Link href={`/admin/orders?status=${s}`} className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-surface">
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
    </div>
  );
}
