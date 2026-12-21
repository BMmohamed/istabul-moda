"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { listUntranslatedProductIds } from "@/lib/admin/data";
import { revalidateCategories, revalidateProducts, revalidateSettings } from "@/lib/admin/revalidate";
import {
  categoryInputSchema,
  orderStatusSchema,
  productInputSchema,
  settingsInputSchema,
  type CategoryInput,
  type ProductInput,
  type SettingsInput,
} from "@/lib/schemas/admin";
import { AdminAuthError, requireAdmin, supabaseAuthServer } from "@/lib/supabase/auth-server";

/*
 * Every admin mutation: requireAdmin() (Supabase Auth + admin_users) → Zod →
 * RLS-protected write with the admin's own session → on-demand revalidation.
 */

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; code: string; fields?: string[] };

const fail = (code: string, fields?: string[]): { ok: false; code: string; fields?: string[] } => ({ ok: false, code, fields });

async function guard<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AdminAuthError) return fail(e.status === 401 ? "unauthenticated" : "forbidden");
    console.error("[admin action]", e);
    return fail("server");
  }
}

const zodFields = (e: z.ZodError) => [...new Set(e.issues.map((i) => i.path.join(".")))];
const zodCode = (e: z.ZodError) => e.issues.find((i) => i.code === "custom")?.message ?? "invalid";

function uniqueViolation(error: { code?: string; message: string }): string | null {
  if (error.code !== "23505") return null;
  if (error.message.includes("sku")) return "sku";
  if (error.message.includes("slug")) return "slug";
  return "invalid";
}

/* ---------------- Auth ---------------- */

export async function loginAction(_prev: { error?: string } | null, form: FormData): Promise<{ error?: string }> {
  const parsed = z
    .object({ email: z.string().trim().email().max(200), password: z.string().min(6).max(200), next: z.string().max(200).optional() })
    .safeParse({ email: form.get("email"), password: form.get("password"), next: form.get("next") || undefined });
  if (!parsed.success) return { error: "invalid" };

  const sb = await supabaseAuthServer();
  const { data, error } = await sb.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error || !data.user) return { error: "invalid" };

  const { data: admin } = await sb.from("admin_users").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!admin) {
    await sb.auth.signOut();
    return { error: "not_admin" };
  }
  const next = parsed.data.next?.startsWith("/admin") && !parsed.data.next.startsWith("//") ? parsed.data.next : "/admin";
  redirect(next);
}

export async function logoutAction() {
  const sb = await supabaseAuthServer();
  await sb.auth.signOut();
  redirect("/admin/login");
}

/* ---------------- Products ---------------- */

export async function saveProduct(input: ProductInput): Promise<ActionResult<{ id: string; slug: string }>> {
  return guard(async () => {
    const { sb } = await requireAdmin();
    const parsed = productInputSchema.safeParse(input);
    if (!parsed.success) return fail(zodCode(parsed.error), zodFields(parsed.error));
    const { id, ...row } = parsed.data;

    let oldSlug: string | null = null;
    if (id) {
      const { data: prev } = await sb.from("products").select("slug").eq("id", id).maybeSingle();
      if (!prev) return fail("not_found");
      oldSlug = prev.slug as string;
      const { error } = await sb.from("products").update(row).eq("id", id);
      if (error) {
        const u = uniqueViolation(error);
        if (u) return fail(u, [u]);
        throw error;
      }
      revalidateProducts([oldSlug, row.slug]);
      return { ok: true, id, slug: row.slug };
    }

    const { data, error } = await sb.from("products").insert(row).select("id").single();
    if (error) {
      const u = uniqueViolation(error);
      if (u) return fail(u, [u]);
      throw error;
    }
    revalidateProducts([row.slug]);
    return { ok: true, id: data.id as string, slug: row.slug };
  });
}

const quickSchema = z
  .object({
    in_stock: z.boolean().optional(),
    is_active: z.boolean().optional(),
    base_price: z.number().min(0).max(1_000_000_000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0);

/** Inline list edits (stock toggle, price, visibility). */
export async function quickUpdateProduct(id: string, patch: z.input<typeof quickSchema>): Promise<ActionResult> {
  return guard(async () => {
    const { sb } = await requireAdmin();
    const parsed = quickSchema.safeParse(patch);
    if (!z.string().uuid().safeParse(id).success || !parsed.success) return fail("invalid");
    const { data, error } = await sb.from("products").update(parsed.data).eq("id", id).select("slug").maybeSingle();
    if (error) throw error;
    if (!data) return fail("not_found");
    revalidateProducts([data.slug as string]);
    return { ok: true };
  });
}

export async function duplicateProduct(id: string): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const { sb } = await requireAdmin();
    if (!z.string().uuid().safeParse(id).success) return fail("invalid");
    const { data: src, error } = await sb
      .from("products")
      .select(
        "category_id, name_ar, name_en, slug, subtitle_ar, subtitle_en, description_ar, description_en, base_price, compare_at_price, images, colors, sizes, specs, size_guide, in_stock, sort_order",
      )
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    if (!src) return fail("not_found");

    const base = String(src.slug).replace(/-copy(-\d+)?$/, "").slice(0, 100);
    for (let n = 1; n <= 30; n++) {
      const slug = `${base}-copy${n > 1 ? `-${n}` : ""}`;
      const { data, error: insErr } = await sb
        .from("products")
        .insert({
          ...src,
          slug,
          sku: null,
          name_ar: `${src.name_ar} (نسخة)`,
          name_en: src.name_en ? `${src.name_en} (copy)` : null,
          is_active: false, // copies start hidden until reviewed
          is_featured: false,
        })
        .select("id")
        .single();
      if (!insErr) {
        revalidateProducts();
        return { ok: true, id: data.id as string };
      }
      if (insErr.code !== "23505") throw insErr;
    }
    return fail("slug");
  });
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  return guard(async () => {
    const { sb } = await requireAdmin();
    if (!z.string().uuid().safeParse(id).success) return fail("invalid");
    const { data, error } = await sb.from("products").delete().eq("id", id).select("slug").maybeSingle();
    if (error) throw error;
    if (!data) return fail("not_found");
    revalidateProducts([data.slug as string]);
    return { ok: true };
  });
}

export async function getUntranslatedIds(): Promise<ActionResult<{ ids: string[] }>> {
  return guard(async () => {
    const { sb } = await requireAdmin();
    return { ok: true, ids: await listUntranslatedProductIds(sb) };
  });
}

/* ---------------- Categories ---------------- */

export async function saveCategory(input: CategoryInput): Promise<ActionResult<{ id: string }>> {
  return guard(async () => {
    const { sb } = await requireAdmin();
    const parsed = categoryInputSchema.safeParse(input);
    if (!parsed.success) return fail(zodCode(parsed.error), zodFields(parsed.error));
    const { id, ...row } = parsed.data;
    const q = id ? sb.from("categories").update(row).eq("id", id).select("id").single() : sb.from("categories").insert(row).select("id").single();
    const { data, error } = await q;
    if (error) {
      const u = uniqueViolation(error);
      if (u) return fail(u, [u]);
      throw error;
    }
    revalidateCategories();
    revalidateProducts(); // size guides & eyebrows on product pages come from categories
    return { ok: true, id: data.id as string };
  });
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  return guard(async () => {
    const { sb } = await requireAdmin();
    if (!z.string().uuid().safeParse(id).success) return fail("invalid");
    const { error } = await sb.from("categories").delete().eq("id", id);
    if (error) throw error;
    revalidateCategories();
    revalidateProducts();
    return { ok: true };
  });
}

/* ---------------- Settings ---------------- */

export async function saveSettings(input: SettingsInput): Promise<ActionResult> {
  return guard(async () => {
    const { sb } = await requireAdmin();
    const parsed = settingsInputSchema.safeParse(input);
    if (!parsed.success) return fail(zodCode(parsed.error), zodFields(parsed.error));
    const { error } = await sb.from("store_settings").update(parsed.data).eq("id", 1);
    if (error) throw error;
    revalidateSettings();
    return { ok: true };
  });
}

/* ---------------- Orders ---------------- */

export async function updateOrderStatus(id: string, status: string): Promise<ActionResult<{ status: string }>> {
  return guard(async () => {
    const { sb } = await requireAdmin();
    const s = orderStatusSchema.safeParse(status);
    if (!z.string().uuid().safeParse(id).success || !s.success) return fail("invalid");
    // Row update takes the same row lock as update_pending_order, so a customer edit
    // racing this either finishes first or gets the 409 "locked" answer.
    const { data, error } = await sb.from("orders").update({ status: s.data }).eq("id", id).select("status").maybeSingle();
    if (error) throw error;
    if (!data) return fail("not_found");
    return { ok: true, status: data.status as string };
  });
}

export async function cancelStalePending(days: number): Promise<ActionResult<{ count: number }>> {
  return guard(async () => {
    const { sb } = await requireAdmin();
    const d = z.number().int().min(1).max(365).safeParse(days);
    if (!d.success) return fail("invalid");
    const { data, error } = await sb.rpc("admin_cancel_stale_pending", { p_older_than_days: d.data });
    if (error) throw error;
    return { ok: true, count: Number(data) };
  });
}

export async function purgeCancelledOrders(): Promise<ActionResult<{ count: number }>> {
  return guard(async () => {
    const { sb } = await requireAdmin();
    const { data, error } = await sb.rpc("admin_purge_cancelled_orders", { p_older_than_days: 90 });
    if (error) throw error;
    return { ok: true, count: Number(data) };
  });
}
