import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { TRANSLATE_MODEL, TranslateError, textsSchema, translateTexts, translationAvailable } from "@/lib/admin/translate";
import { adminRoute } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** GET → is auto-translate configured? (lets the editor hide/disable the button) */
export async function GET() {
  const auth = await adminRoute();
  if (auth.res) return auth.res;
  return json({ ok: true, available: translationAvailable(), model: TRANSLATE_MODEL });
}

/**
 * POST { texts: { key: arabic } } → { ok, texts: { key: english } }
 * 503 no_key when GEMINI_API_KEY is missing, 502 when Gemini fails.
 */
export async function POST(req: NextRequest) {
  const auth = await adminRoute();
  if (auth.res) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, code: "validation" }, 400);
  }
  const parsed = z.object({ texts: textsSchema }).safeParse(body);
  if (!parsed.success) return json({ ok: false, code: "validation" }, 400);

  try {
    return json({ ok: true, texts: await translateTexts(parsed.data.texts) });
  } catch (e) {
    if (e instanceof TranslateError) {
      if (e.code === "no_key") return json({ ok: false, code: "no_key" }, 503);
      console.error("[translate]", e.message);
      return json({ ok: false, code: e.code }, 502);
    }
    throw e;
  }
}
