import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { revalidateEverything } from "@/lib/admin/revalidate";
import { backupSchema } from "@/lib/schemas/admin";
import { adminRoute } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

const requestSchema = z.object({
  backup: z.unknown(),
  include_orders: z.boolean().default(false),
  dry_run: z.boolean().default(true),
});

/**
 * Safe restore: the WHOLE file is Zod-validated first (dry_run returns counts only),
 * then `admin_restore_backup` upserts everything in ONE transaction (never deletes).
 */
export async function POST(req: NextRequest) {
  const auth = await adminRoute();
  if (auth.res) return auth.res;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, code: "validation", issues: ["not JSON"] }, 400);
  }
  const reqParsed = requestSchema.safeParse(body);
  if (!reqParsed.success) return json({ ok: false, code: "validation", issues: ["bad request"] }, 400);

  const parsed = backupSchema.safeParse(reqParsed.data.backup);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 8).map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    return json({ ok: false, code: "validation", issues }, 400);
  }
  const b = parsed.data;

  // Referential sanity: every product category must exist in the file or the database.
  const fileCats = new Set(b.categories.map((c) => c.id));
  const missing = [...new Set(b.products.map((p) => p.category_id).filter((id): id is string => !!id && !fileCats.has(id)))];
  if (missing.length) {
    const { data } = await auth.sb.from("categories").select("id").in("id", missing.slice(0, 200));
    const found = new Set((data ?? []).map((r) => r.id as string));
    const absent = missing.filter((id) => !found.has(id));
    if (absent.length) return json({ ok: false, code: "validation", issues: [`unknown category_id: ${absent.slice(0, 3).join(", ")}`] }, 400);
  }

  const counts = {
    categories: b.categories.length,
    products: b.products.length,
    orders: reqParsed.data.include_orders ? (b.orders?.length ?? 0) : 0,
    store_settings: b.store_settings ? 1 : 0,
  };
  if (reqParsed.data.dry_run) return json({ ok: true, dry_run: true, counts });

  const { data, error } = await auth.sb.rpc("admin_restore_backup", { p: b, p_include_orders: reqParsed.data.include_orders });
  if (error) {
    console.error("[restore]", error.message);
    return json({ ok: false, code: error.code === "23505" ? "conflict" : "server", issues: [error.message] }, error.code === "23505" ? 409 : 500);
  }
  revalidateEverything();
  return json({ ok: true, dry_run: false, counts: data });
}
