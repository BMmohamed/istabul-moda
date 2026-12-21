"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DatabaseBackup, ExternalLink, FolderTree, LayoutDashboard, LogOut, Package, Settings, ShoppingBag } from "lucide-react";
import { logoutAction } from "@/app/admin/actions";
import { LanguageToggle } from "@/components/layout/PrefToggles";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useAdminT } from "./ui";

const LINKS = [
  { href: "/admin", key: "dashboard", icon: LayoutDashboard },
  { href: "/admin/orders", key: "orders", icon: ShoppingBag },
  { href: "/admin/products", key: "products", icon: Package },
  { href: "/admin/categories", key: "categories", icon: FolderTree },
  { href: "/admin/settings", key: "settings", icon: Settings },
  { href: "/admin/backup", key: "backup", icon: DatabaseBackup },
] as const;

export function AdminNav({ email }: { email: string }) {
  const t = useAdminT();
  const { settings, pick } = usePrefs();
  const path = usePathname();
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
            <Link href="/" target="_blank" className="grid size-10 place-items-center text-white hover:text-accent-sky" aria-label={t.nav.viewStore} title={t.nav.viewStore}>
              <ExternalLink className="size-5" />
            </Link>
            <LanguageToggle />
            <form action={logoutAction}>
              <button type="submit" className="grid size-10 place-items-center text-white hover:text-accent-sky" aria-label={t.nav.logout} title={t.nav.logout}>
                <LogOut className="size-5 rtl:rotate-180" />
              </button>
            </form>
          </div>
        </div>
        <nav className="border-t border-white/10 bg-ink" aria-label={t.title}>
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
    </>
  );
}
