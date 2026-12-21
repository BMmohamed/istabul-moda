import { Suspense } from "react";
import type { Metadata } from "next";
import { OrderView } from "@/components/order/OrderView";
import { getPrefs } from "@/lib/prefs";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getPrefs();
  // never index order pages; never leak the token through the Referer header
  return { title: t.order.metaTitle, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function OrderPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <Suspense>
      <OrderView code={decodeURIComponent(code).toUpperCase()} />
    </Suspense>
  );
}
