"use client";

import Image from "next/image";
import { useActionState } from "react";
import { LogIn } from "lucide-react";
import { loginAction } from "@/app/admin/actions";
import { LanguageToggle } from "@/components/layout/PrefToggles";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { btnPrimary, inputCls, useAdminT } from "./ui";

export function LoginForm({ next, initialError }: { next?: string; initialError?: string }) {
  const t = useAdminT();
  const { settings, pick } = usePrefs();
  const [state, action, pending] = useActionState(loginAction, initialError ? { error: initialError } : null);
  const error = state?.error === "not_admin" ? t.login.notAdmin : state?.error ? t.login.invalid : null;

  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3 text-white">
          <Image src={settings.logo_url} alt="" width={44} height={44} className="rounded-full ring-1 ring-accent" priority />
          <div className="leading-tight">
            <p className="font-bold">{pick(settings.store_name_ar, settings.store_name_en)}</p>
            <p className="text-xs font-semibold text-accent-sky">{t.title}</p>
          </div>
        </div>
        <LanguageToggle />
      </div>
      <form action={action} className="space-y-4 border-t-2 border-accent bg-card p-5">
        <h1 className="text-xl font-bold">{t.login.title}</h1>
        {next && <input type="hidden" name="next" value={next} />}
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-xs font-semibold text-muted">
            {t.login.email}
          </label>
          <input id="email" name="email" type="email" autoComplete="username" required dir="ltr" className={inputCls} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-xs font-semibold text-muted">
            {t.login.password}
          </label>
          <input id="password" name="password" type="password" autoComplete="current-password" required minLength={6} dir="ltr" className={inputCls} />
        </div>
        {error && (
          <p role="alert" className="border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
          <LogIn className="size-4 rtl:rotate-180" />
          {t.login.submit}
        </button>
        <p className="text-xs text-muted">{t.login.hint}</p>
      </form>
    </div>
  );
}
