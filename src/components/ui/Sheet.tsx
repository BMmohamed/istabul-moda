"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { usePrefs } from "@/components/providers/PrefsProvider";

type Side = "start" | "bottom" | "responsive";

const PANEL: Record<Side, { base: string; closed: string }> = {
  start: {
    base: "inset-y-0 start-0 h-full w-[min(88vw,360px)]",
    closed: "ltr:-translate-x-full rtl:translate-x-full",
  },
  bottom: {
    base: "inset-x-0 bottom-0 max-h-[90svh]",
    closed: "translate-y-full",
  },
  // bottom sheet on mobile, end-side sheet from 768px
  responsive: {
    base: "inset-x-0 bottom-0 max-h-[90svh] md:inset-x-auto md:inset-y-0 md:end-0 md:h-full md:max-h-none md:w-[420px]",
    closed: "translate-y-full md:translate-y-0 md:ltr:translate-x-full md:rtl:-translate-x-full",
  },
};

const subscribe = () => () => {};

/**
 * Accessible drawer/sheet. When closed it is `invisible` + `pointer-events-none`
 * + `inert` once the slide-out finishes, so it can never peek into view.
 */
export function Sheet({
  open,
  onClose,
  side = "bottom",
  title,
  icon,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  side?: Side;
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { t } = usePrefs();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);

  // Keep the latest onClose without re-running the open effect: parents pass a new
  // function on every render (e.g. each keystroke in the checkout form), and re-running
  // the effect would steal focus from the input and close the phone keyboard.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    document.addEventListener("keydown", onKey);
    panelRef.current?.focus(); // once, when the sheet opens
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!mounted) return null;
  const panel = PANEL[side];

  return createPortal(
    <div
      className={`fixed inset-0 z-50 transition-[visibility] duration-300 ${
        open ? "visible" : "pointer-events-none invisible"
      }`}
      aria-hidden={!open}
      inert={!open}
    >
      <div
        className={`absolute inset-0 bg-ink/50 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`absolute flex flex-col overflow-hidden bg-card shadow-float outline-none transition-transform duration-300 ease-out ${
          side === "start" ? "" : "border-t-2 border-accent md:border-t-0 md:border-s"
        } ${panel.base} ${open ? "translate-x-0 translate-y-0" : panel.closed}`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 id={titleId} className="flex min-w-0 items-center gap-2 text-lg font-bold">
            {icon}
            <span className="truncate">{title}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.nav.close}
            className="grid size-11 shrink-0 place-items-center border border-line bg-surface text-ink hover:bg-mist"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer}
      </div>
    </div>,
    document.body,
  );
}
