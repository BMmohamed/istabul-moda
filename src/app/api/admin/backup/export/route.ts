import { NextResponse } from "next/server";
import { buildBackup, stamp } from "@/lib/admin/backup";
import { adminRoute } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Full JSON backup (categories, products, settings, orders) as a download. */
export async function GET() {
  const auth = await adminRoute();
  if (auth.res) return auth.res;
  const backup = await buildBackup(auth.sb);
  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="istanbul-moda-backup-${stamp()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
