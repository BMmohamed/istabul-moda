"use client";

import { usePrefs } from "@/components/providers/PrefsProvider";
import { CurrencyToggle } from "./PrefToggles";

export function TopBar() {
  const { settings, pick } = usePrefs();
  const announcement = pick(settings.announcement_ar, settings.announcement_en);
  return (
    <div className="bg-ink-soft text-white">
      <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-3 px-4">
        <p className="min-w-0 truncate text-xs text-white/80">{announcement}</p>
        <CurrencyToggle />
      </div>
    </div>
  );
}
