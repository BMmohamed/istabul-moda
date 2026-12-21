import { NextResponse } from "next/server";
import { fetchAll, productsCsv, stamp } from "@/lib/admin/backup";
import { adminRoute } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Products as UTF-8 (BOM) CSV for Excel. */
export async function GET() {
  const auth = await adminRoute();
  if (auth.res) return auth.res;
  const [products, categories] = await Promise.all([
    fetchAll(auth.sb, "products", "*", "sort_order"),
    fetchAll(auth.sb, "categories", "id, slug"),
  ]);
  return new NextResponse(productsCsv(products, categories), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="istanbul-moda-products-${stamp()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
