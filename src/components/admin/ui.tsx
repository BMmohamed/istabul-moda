"use client";

import { useId } from "react";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { getAdminDict } from "@/i18n/admin";
import { inputCls } from "./styles";

export * from "./styles";

/* Small, sharp-cornered admin form primitives (CLAUDE.md §2.3). */

export function useAdminT() {
  const { locale } = usePrefs();
  return getAdminDict(locale);
}

export function Section({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="border border-line bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="text-base font-bold">{title}</h2>
        {actions}
      </header>
      <div className="space-y-4 p-4">{children}</div>
    </section>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: (id: string) => React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={`min-w-0 space-y-1.5 ${className}`}>
      <label htmlFor={id} className="block text-xs font-semibold text-muted">
        {label}
      </label>
      {children(id)}
      {error ? <p className="text-xs text-red-700">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  hint,
  error,
  dir,
  type = "text",
  placeholder,
  className,
  inputMode,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  error?: string | null;
  dir?: "rtl" | "ltr" | "auto";
  type?: string;
  placeholder?: string;
  className?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  required?: boolean;
}) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(id) => (
        <input
          id={id}
          type={type}
          dir={dir}
          value={value}
          inputMode={inputMode}
          required={required}
          placeholder={placeholder}
          aria-invalid={!!error}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputCls} ${type === "number" ? "tabular-nums" : ""}`}
        />
      )}
    </Field>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  dir,
  rows = 4,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  dir?: "rtl" | "ltr";
  rows?: number;
  error?: string | null;
}) {
  return (
    <Field label={label} error={error}>
      {(id) => (
        <textarea
          id={id}
          dir={dir}
          rows={rows}
          value={value}
          aria-invalid={!!error}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputCls} py-2 leading-relaxed`}
        />
      )}
    </Field>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-[var(--color-ink)]" />
      <span>{label}</span>
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <Field label={label} className={className}>
      {(id) => (
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function StatusPill({ tone, children }: { tone: "ink" | "muted" | "gold" | "green" | "red" | "blue" | "violet" | "amber"; children: React.ReactNode }) {
  const map = {
    ink: "border-ink text-ink",
    muted: "border-line text-muted",
    gold: "border-gold bg-gold-pale text-[#7a5a17]",
    green: "border-emerald-300 bg-emerald-50 text-emerald-800",
    red: "border-red-200 bg-red-50 text-red-700",
    blue: "border-accent-pale bg-mist text-accent",
    violet: "border-violet-200 bg-violet-50 text-violet-800",
    amber: "border-amber-200 bg-amber-50 text-amber-800",
  } as const;
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${map[tone]}`}>{children}</span>;
}

/** In stock / sold out switch used in every compact row. */
export function StockButton({ inStock, onChange, disabled }: { inStock: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const t = useAdminT();
  return (
    <button
      type="button"
      aria-pressed={inStock}
      disabled={disabled}
      onClick={() => onChange(!inStock)}
      className={`min-h-11 min-w-18 shrink-0 border px-3 text-xs font-semibold disabled:opacity-60 ${
        inStock ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      {inStock ? t.products.inStock : t.products.outOfStock}
    </button>
  );
}

/** Sticky tab bar. Panels stay mounted (see TabPanel) so typed values and uploads survive a switch. */
export function Tabs<K extends string>({
  id,
  tabs,
  value,
  onChange,
}: {
  id: string;
  tabs: { key: K; label: string; count?: number; error?: boolean }[];
  value: K;
  onChange: (k: K) => void;
}) {
  const t = useAdminT();
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step = (e.key === "ArrowRight") !== rtl ? 1 : -1;
    const next = tabs[(tabs.findIndex((x) => x.key === value) + step + tabs.length) % tabs.length];
    onChange(next.key);
    document.getElementById(`${id}-tab-${next.key}`)?.focus();
  };
  return (
    <div
      role="tablist"
      onKeyDown={onKeyDown}
      className="sticky top-14 z-20 -mx-4 flex border-b border-line bg-card px-2 md:top-[101px] md:mx-0 md:border md:px-2"
    >
      {tabs.map((tab) => {
        const active = tab.key === value;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`${id}-tab-${tab.key}`}
            aria-selected={active}
            aria-controls={`${id}-panel-${tab.key}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.key)}
            className={`flex min-h-12 flex-auto items-center justify-center gap-1.5 border-b-2 px-1 text-[13px] whitespace-nowrap md:flex-none md:px-5 md:text-sm ${
              active ? "border-ink font-bold text-ink" : "border-transparent font-semibold text-muted hover:text-ink"
            }`}
          >
            {tab.label}
            {!!tab.count && <span className="hidden rounded-full bg-mist px-1.5 text-xs tabular-nums md:inline">{tab.count}</span>}
            {tab.error && <span role="img" aria-label={t.editor.errors.invalid} className="size-2 shrink-0 rounded-full bg-red-600" />}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ id, name, active, children }: { id: string; name: string; active: string; children: React.ReactNode }) {
  return (
    <div role="tabpanel" id={`${id}-panel-${name}`} aria-labelledby={`${id}-tab-${name}`} hidden={name !== active}>
      {children}
    </div>
  );
}

/** Fixed save bar; on phones it sits above the bottom navigation when that is visible. */
export function SaveBar({ children, aboveNav = false }: { children: React.ReactNode; aboveNav?: boolean }) {
  return (
    <div
      className={`fixed inset-x-0 z-30 border-t border-line bg-card/95 backdrop-blur md:bottom-0 ${
        aboveNav ? "bottom-[calc(3.5rem+env(safe-area-inset-bottom))]" : "bottom-0 pb-[env(safe-area-inset-bottom)]"
      }`}
    >
      <div className="mx-auto flex max-w-[1280px] items-center justify-end gap-3 px-4 py-3 md:px-6">{children}</div>
    </div>
  );
}

/** Collapsible group for the OPTIONAL English fields. */
export function EnglishFields({ children, defaultOpen = false }: { children: React.ReactNode; defaultOpen?: boolean }) {
  const t = useAdminT();
  return (
    <details open={defaultOpen} className="group border border-dashed border-line bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-semibold">
        <span>
          {t.common.english} <span className="eyebrow ms-1 text-muted">EN</span>
        </span>
        <span className="text-muted transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div dir="ltr" className="space-y-4 border-t border-line p-3 font-latin">
        <p className="text-xs text-muted">{t.common.englishHint}</p>
        {children}
      </div>
    </details>
  );
}
