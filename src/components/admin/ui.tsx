"use client";

import { useId } from "react";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { getAdminDict } from "@/i18n/admin";

/* Small, sharp-cornered admin form primitives (CLAUDE.md §2.3). */

export function useAdminT() {
  const { locale } = usePrefs();
  return getAdminDict(locale);
}

export const inputCls =
  "min-h-11 w-full rounded-none border border-line bg-card px-3 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-accent aria-[invalid=true]:border-red-600";
export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-accent bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-soft disabled:opacity-60";
export const btnOutline =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-line bg-card px-4 text-sm font-semibold text-ink hover:bg-mist disabled:opacity-60";
export const btnDanger =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-red-200 bg-card px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60";
export const btnIcon = "grid size-11 shrink-0 place-items-center border border-line bg-card text-ink hover:bg-mist disabled:opacity-40";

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

export const STATUS_TONE = {
  pending: "blue",
  confirmed: "ink",
  shipped: "violet",
  arrived: "amber",
  delivered: "green",
  cancelled: "red",
} as const;
