import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { revalidateProducts } from "@/lib/admin/revalidate";
import { TranslateError, translateTexts } from "@/lib/admin/translate";
import { applyProductTexts, collectProductTexts, type TranslatableProduct } from "@/lib/admin/translation-keys";
import { adminRoute } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

const COLUMNS = "id, slug, name_ar, name_en, subtitle_ar, subtitle_en, description_ar, description_en, colors, sizes, specs, size_guide";

/**
 * Bulk auto-translate: POST { ids: uuid[] (≤ 5) } → fills EMPTY English fields of
 * those products (one Gemini call each), saves once, revalidates. The client loops
 * over batches and drives the progress bar.
 */
export async function POST(req: NextRequest) {
  const auth = await adminRoute();
  if (auth.res) return auth.res;
  const { sb } = auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, code: "validation" }, 400);
  }
  const parsed = z.object({ ids: z.array(z.string().uuid()).min(1).max(5) }).safeParse(body);
  if (!parsed.success) return json({ ok: false, code: "validation" }, 400);

  const { data, error } = await sb.from("products").select(COLUMNS).in("id", parsed.data.ids);
  if (error) return json({ ok: false, code: "server" }, 500);

  const done: string[] = [];
  const failed: string[] = [];
  const slugs: string[] = [];

  for (const row of (data ?? []) as (TranslatableProduct & { id: string; slug: string })[]) {
    const texts = collectProductTexts(row);
    if (!Object.keys(texts).length) {
      done.push(row.id);
      continue;
    }
    try {
      const en = await translateTexts(texts);
      const next = applyProductTexts(row, en);
      const { error: upErr } = await sb
        .from("products")
        .update({
          name_en: next.name_en ?? null,
          subtitle_en: next.subtitle_en ?? null,
          description_en: next.description_en ?? null,
          colors: next.colors,
          sizes: next.sizes,
          specs: next.specs,
          size_guide: next.size_guide ?? null,
        })
        .eq("id", row.id);
      if (upErr) throw upErr;
      done.push(row.id);
      slugs.push(row.slug);
    } catch (e) {
      if (e instanceof TranslateError && e.code === "no_key") return json({ ok: false, code: "no_key" }, 503);
      console.error("[bulk translate]", row.id, e instanceof Error ? e.message : e);
      failed.push(row.id);
    }
  }

  if (slugs.length) revalidateProducts(slugs);
  return json({ ok: true, done, failed });
}
