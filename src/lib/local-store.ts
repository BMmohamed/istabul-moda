"use client";

import { useEffect, useRef, useState } from "react";

/**
 * State persisted in localStorage. Starts with `initial` on the server and on the
 * first client render (no hydration mismatch), then loads the saved value.
 * `hydrated` tells consumers when the saved value is in.
 */
export function usePersistentState<T>(key: string, initial: T, validate: (v: unknown) => v is T) {
  const [value, setValue] = useState<T>(initial);
  const [hydrated, setHydrated] = useState(false);
  const validateRef = useRef(validate);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (validateRef.current(parsed)) setValue(parsed);
      }
    } catch {
      // corrupted or unavailable storage — start fresh
    }
    setHydrated(true);

    // keep tabs in sync
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key || !e.newValue) return;
      try {
        const parsed: unknown = JSON.parse(e.newValue);
        if (validateRef.current(parsed)) setValue(parsed);
      } catch {}
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value, hydrated]);

  return [value, setValue, hydrated] as const;
}
