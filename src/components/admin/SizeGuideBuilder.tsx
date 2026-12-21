"use client";

import { Plus, X } from "lucide-react";
import type { SizeGuide } from "@/types/store";
import { EnglishFields, TextField, btnIcon, btnOutline, inputCls, useAdminT } from "./ui";

const splitCols = (s: string) => s.split(/[,،]/).map((c) => c.trim());

export const DEFAULT_GUIDE: SizeGuide = {
  columns_ar: ["الوزن", "الصدر (سم)", "الخصر (سم)"],
  columns_en: ["Weight", "Bust (cm)", "Waist (cm)"],
  rows: [
    { label: "S", values: ["45-55 كغ", "84-88", "64-68"] },
    { label: "M", values: ["55-65 كغ", "88-94", "68-74"] },
    { label: "L", values: ["65-75 كغ", "94-100", "74-80"] },
    { label: "XL", values: ["75-85 كغ", "100-106", "80-86"] },
  ],
  note_ar: null,
  note_en: null,
};

/** Table builder for a size guide: comma-separated columns + one row per size. */
export function SizeGuideBuilder({ value, onChange }: { value: SizeGuide; onChange: (g: SizeGuide) => void }) {
  const t = useAdminT();
  const cols = value.columns_ar.length;

  const setRow = (i: number, row: SizeGuide["rows"][number]) => onChange({ ...value, rows: value.rows.map((r, k) => (k === i ? row : r)) });

  return (
    <div className="space-y-3">
      <TextField
        label={t.editor.columns}
        value={value.columns_ar.join("، ")}
        onChange={(v) => {
          const next = splitCols(v).slice(0, 8);
          onChange({ ...value, columns_ar: next, rows: value.rows.map((r) => ({ ...r, values: next.map((_, i) => r.values[i] ?? "") })) });
        }}
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="border border-line bg-mist px-2 py-1 text-start text-xs">{t.editor.rowLabel}</th>
              {value.columns_ar.map((c, i) => (
                <th key={i} className="border border-line bg-mist px-2 py-1 text-start text-xs">
                  {c}
                </th>
              ))}
              <th className="w-11 border border-line bg-mist" />
            </tr>
          </thead>
          <tbody>
            {value.rows.map((r, i) => (
              <tr key={i}>
                <td className="border border-line p-0">
                  <input value={r.label} onChange={(e) => setRow(i, { ...r, label: e.target.value })} className={`${inputCls} border-0`} dir="ltr" />
                </td>
                {Array.from({ length: cols }).map((_, c) => (
                  <td key={c} className="border border-line p-0">
                    <input
                      value={r.values[c] ?? ""}
                      onChange={(e) => setRow(i, { ...r, values: Array.from({ length: cols }, (_, k) => (k === c ? e.target.value : (r.values[k] ?? ""))) })}
                      className={`${inputCls} border-0 tabular-nums`}
                    />
                  </td>
                ))}
                <td className="border border-line p-0">
                  <button type="button" onClick={() => onChange({ ...value, rows: value.rows.filter((_, k) => k !== i) })} className={`${btnIcon} border-0 text-red-700`} aria-label={t.common.remove}>
                    <X className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        onClick={() => onChange({ ...value, rows: [...value.rows, { label: "", values: Array(cols).fill("") }] })}
        disabled={value.rows.length >= 20}
        className={btnOutline}
      >
        <Plus className="size-4" />
        {t.editor.addRow}
      </button>
      <TextField label={t.editor.note} value={value.note_ar ?? ""} onChange={(v) => onChange({ ...value, note_ar: v })} />
      <EnglishFields>
        <TextField
          label={t.editor.columnsEn}
          value={(value.columns_en ?? []).join(", ")}
          onChange={(v) => onChange({ ...value, columns_en: splitCols(v).slice(0, 8) })}
        />
        <TextField label={t.editor.noteEn} value={value.note_en ?? ""} onChange={(v) => onChange({ ...value, note_en: v })} />
      </EnglishFields>
    </div>
  );
}
