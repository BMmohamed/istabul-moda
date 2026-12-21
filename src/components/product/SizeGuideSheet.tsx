"use client";

import { Ruler } from "lucide-react";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { Sheet } from "@/components/ui/Sheet";
import type { SizeGuide } from "@/types/store";

export function SizeGuideSheet({ guide, open, onClose }: { guide: SizeGuide; open: boolean; onClose: () => void }) {
  const { t, locale, pick } = usePrefs();
  const columns = locale === "en" && guide.columns_en?.length === guide.columns_ar.length ? guide.columns_en : guide.columns_ar;
  const note = pick(guide.note_ar, guide.note_en);
  return (
    <Sheet open={open} onClose={onClose} side="bottom" title={t.product.sizeGuide} icon={<Ruler className="size-5 text-accent" />}>
      <div className="mx-auto w-full max-w-2xl px-4 py-5">
        <div className="overflow-x-auto border border-line">
          <table className="w-full text-sm">
            <thead className="bg-surface">
              <tr>
                {columns.map((c) => (
                  <th key={c} scope="col" className="whitespace-nowrap px-3 py-2.5 text-start font-bold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {guide.rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row" className="px-3 py-2.5 text-start font-bold">
                    {r.label}
                  </th>
                  {r.values.map((v, i) => (
                    <td key={i} className="whitespace-nowrap px-3 py-2.5 tabular-nums text-muted">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {note && <p className="mt-3 text-xs leading-relaxed text-muted">{note}</p>}
      </div>
    </Sheet>
  );
}
