"use client";

import { useState } from "react";
import { ClipboardCopy, Sparkles } from "lucide-react";
import { useToast } from "@/components/providers/ToastProvider";
import { buildImportPrompt, parseProductImport, type ImportedFields } from "@/lib/admin/product-import";
import type { Category } from "@/types/store";
import { Section, btnOutline, btnPrimary, inputCls, useAdminT } from "./ui";

/** "Fill with AI": copy the fixed prompt, paste the JSON the AI returned, fill the editor form. */
export function ProductImport({
  categories,
  onApply,
}: {
  categories: Category[];
  /** Applies the data to the form and returns extra notes (e.g. colors still waiting for their photo). */
  onApply: (data: ImportedFields) => string[];
}) {
  const t = useAdminT();
  const toast = useToast();
  const [raw, setRaw] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(buildImportPrompt(categories));
      toast(t.editor.import.copied);
    } catch {
      toast(t.common.error);
    }
  };

  const fill = () => {
    setError(null);
    const res = parseProductImport(raw, categories);
    if (!res.ok) {
      setNotes([]);
      setError(t.editor.import[res.reason === "empty" ? "empty" : res.reason === "json" ? "json" : "shape"]);
      return;
    }
    const extra = onApply(res.data);
    const warn = res.warnings.map((w) => {
      const [kind, ...rest] = w.split(":");
      const label = kind === "category" ? t.editor.import.warnCategory : t.editor.import.warnHex;
      return `${label} ${rest.join(":")}`;
    });
    setNotes([...warn, ...extra]);
    setRaw("");
    toast(t.editor.import.filled);
  };

  return (
    <Section
      title={t.editor.import.title}
      actions={
        <button type="button" onClick={copyPrompt} className={btnOutline}>
          <ClipboardCopy className="size-4" />
          {t.editor.import.copy}
        </button>
      }
    >
      <p className="text-sm text-muted">{t.editor.import.hint}</p>
      <textarea
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        rows={5}
        dir="ltr"
        spellCheck={false}
        placeholder={t.editor.import.placeholder}
        aria-invalid={!!error}
        className={`${inputCls} py-2 font-mono text-xs`}
      />
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      {notes.length > 0 && (
        <ul className="space-y-1 border border-line bg-surface p-3 text-sm">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <button type="button" onClick={fill} disabled={!raw.trim()} className={btnPrimary}>
        <Sparkles className="size-4" />
        {t.editor.import.fill}
      </button>
    </Section>
  );
}
