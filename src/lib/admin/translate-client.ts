"use client";

export type TranslateResult = { ok: true; texts: Record<string, string> } | { ok: false; code: "no_key" | "upstream" | "error" };

/** Calls the admin-only /api/admin/translate route. Never throws. */
export async function requestTranslation(texts: Record<string, string>): Promise<TranslateResult> {
  if (!Object.keys(texts).length) return { ok: true, texts: {} };
  try {
    const res = await fetch("/api/admin/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texts }),
    });
    if (res.status === 503) return { ok: false, code: "no_key" };
    const body = (await res.json().catch(() => null)) as { ok?: boolean; texts?: Record<string, string> } | null;
    if (!res.ok || !body?.ok || !body.texts) return { ok: false, code: res.status === 502 ? "upstream" : "error" };
    return { ok: true, texts: body.texts };
  } catch {
    return { ok: false, code: "error" };
  }
}

/** Latin slug from English name / SKU (Arabic-only names get a short random slug). */
export function slugify(...sources: (string | null | undefined)[]): string {
  for (const s of sources) {
    const slug = (s ?? "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/g, "");
    if (slug.length >= 3) return slug;
  }
  return `item-${Math.random().toString(36).slice(2, 8)}`;
}
