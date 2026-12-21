"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { SystemScreen } from "@/components/layout/SystemScreen";
import { usePrefs } from "@/components/providers/PrefsProvider";

/** Route-level error boundary (root layout + providers stay mounted). */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t, settings, pick } = usePrefs();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <SystemScreen
      title={t.system.errorTitle}
      text={t.system.errorText}
      logo={settings.logo_url}
      storeName={pick(settings.store_name_ar, settings.store_name_en)}
      homeLabel={t.system.backHome}
      action={
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-12 items-center gap-2 border border-accent bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-bright"
        >
          <RotateCcw className="size-4" />
          {t.system.retry}
        </button>
      }
    />
  );
}
