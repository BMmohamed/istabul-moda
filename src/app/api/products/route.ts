import { NextResponse, type NextRequest } from "next/server";
import { listProducts, parseProductQuery } from "@/lib/catalog";

export const dynamic = "force-dynamic";

/** Server-paginated product listing. Never CDN-cached (no stale s-maxage). */
export async function GET(req: NextRequest) {
  const query = parseProductQuery(Object.fromEntries(req.nextUrl.searchParams));
  const page = await listProducts(query);
  return NextResponse.json(page, { headers: { "Cache-Control": "no-store" } });
}
