"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { DatabaseBackup, ExternalLink, FolderTree, LayoutDashboard, LogOut, Menu, Package, Settings, ShoppingBag } from "lucide-react";
import { logoutAction } from "@/app/admin/actions";
import { LanguageToggle } from "@/components/layout/PrefToggles";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { Sheet } from "@/components/ui/Sheet";
import { useAdminT } from "./ui";

const LINKS = [
  { href: "/admin", key: "dashboard", icon: LayoutDashboard },
  { href: "/admin/orders", key: "orders", icon: ShoppingBag },
  { href: "/admin/products", key: "products", icon: Package },
  { href: "/admin/categories", key: "categories", icon: FolderTree },
  { href: "/admin/settings", key: "settings", icon: Settings },
  { href: "/admin/backup", key: "backup", icon: DatabaseBackup },
] as const;

const MAIN = LINKS.slice(0, 3); // phone bottom bar
const MORE = LINKS.slice(3); // phone «المزيد» sheet
const moreItem = "flex min-h-13 w-full items-center gap-3 px-4 text-start text-sm font-semibold hover:bg-mist";
const barItem = "flex h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold";

export function AdminNav({ email }: { email: string }) {
  const t = useAdminT();
  const { settings, pick } = usePrefs();
  const path = usePathname();
  const [more, setMore] = useState(false);
  // The product editor has its own back button and save bar.
  const inEditor = /^\/admin\/products\/[^/]+$/.test(path);
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

  return (
    <>
      <header className="sticky top-0 z-40 bg-ink text-white">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-4 md:px-6">
          <Link href="/admin" className="flex min-w-0 items-center gap-2">
            <Image src={settings.logo_url} alt="" width={32} height={32} className="shrink-0 rounded-full ring-1 ring-accent" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-bold">{pick(settings.store_name_ar, settings.store_name_en)}</span>
              <span className="block truncate text-[11px] font-semibold text-accent-sky">{t.title}</span>
            </span>
          </Link>
          <div className="ms-auto flex items-center gap-1">
            <span className="hidden max-w-48 truncate text-xs text-white/60 lg:inline" dir="ltr">
              {email}
            </span>
            <Link href="/" target="_blank" className="hidden size-10 place-items-center text-white hover:text-accent-sky md:grid" aria-label={t.nav.viewStore} title={t.nav.viewStore}>
              <ExternalLink className="size-5" />
            </Link>
            <LanguageToggle />
            <form action={logoutAction} className="hidden md:block">
              <button type="submit" className="grid size-10 place-items-center text-white hover:text-accent-sky" aria-label={t.nav.logout} title={t.nav.logout}>
                <LogOut className="size-5 rtl:rotate-180" />
              </button>
            </form>
          </div>
        </div>
        <nav className="hidden border-t border-white/10 bg-ink md:block" aria-label={t.title}>
          <ul className="no-scrollbar mx-auto flex max-w-[1280px] gap-1 overflow-x-auto px-2 md:px-4">
            {LINKS.map(({ href, key, icon: Icon }) => (
              <li key={href} className="shrink-0">
                <Link
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-semibold ${
                    isActive(href) ? "border-accent text-white" : "border-transparent text-white/60 hover:text-white"
                  }`}
                >
                  <Icon className="size-4" />
                  {t.nav[key]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {!inEditor && (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:hidden" aria-label={t.title}>
          <ul className="grid grid-cols-4">
            {MAIN.map(({ href, key, icon: Icon }) => (
              <li key={href}>
                <Link href={href} aria-current={isActive(href) ? "page" : undefined} className={`${barItem} ${isActive(href) ? "text-accent" : "text-muted"}`}>
                  <Icon className="size-5" />
                  {t.nav[key]}
                </Link>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => setMore(true)}
                aria-haspopup="dialog"
                aria-expanded={more}
                className={`${barItem} ${MORE.some((l) => isActive(l.href)) ? "text-accent" : "text-muted"}`}
              >
                <Menu className="size-5" />
                {t.nav.more}
              </button>
            </li>
          </ul>
        </nav>
      )}

      <Sheet open={more} onClose={() => setMore(false)} side="bottom" title={t.nav.more}>
        <ul className="divide-y divide-line pb-[env(safe-area-inset-bottom)]">
          {MORE.map(({ href, key, icon: Icon }) => (
            <li key={href}>
              <Link href={href} onClick={() => setMore(false)} className={moreItem}>
                <Icon className="size-5 text-accent" />
                {t.nav[key]}
              </Link>
            </li>
          ))}
          <li>
            <a href="/" target="_blank" rel="noreferrer" className={moreItem}>
              <ExternalLink className="size-5 text-accent" />
              {t.nav.viewStore}
            </a>
          </li>
          <li>
            <form action={logoutAction}>
              <button type="submit" className={`${moreItem} text-red-700`}>
                <LogOut className="size-5 rtl:rotate-180" />
                {t.nav.logout}
              </button>
            </form>
          </li>
        </ul>
      </Sheet>
    </>
  );
}
