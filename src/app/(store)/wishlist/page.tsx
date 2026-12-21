import type { Metadata } from "next";
import { WishlistView } from "@/components/wishlist/WishlistView";
import { getPrefs } from "@/lib/prefs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getPrefs();
  return { title: t.wishlist.title, robots: { index: false } };
}

export default function WishlistPage() {
  return <WishlistView />;
}
