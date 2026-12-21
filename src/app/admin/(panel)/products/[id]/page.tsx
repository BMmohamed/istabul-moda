import { notFound } from "next/navigation";
import { ProductEditor } from "@/components/admin/ProductEditor";
import { getAdminProduct, listAdminCategories } from "@/lib/admin/data";
import { translationAvailable } from "@/lib/admin/translate";
import { requireAdmin } from "@/lib/supabase/auth-server";

type Params = Promise<{ id: string }>;

export default async function EditProductPage({ params }: { params: Params }) {
  const { id } = await params;
  const { sb } = await requireAdmin();
  const [product, categories] = await Promise.all([getAdminProduct(sb, id), listAdminCategories(sb)]);
  if (!product) notFound();
  // key: remount the form when navigating between products (e.g. after Duplicate)
  return <ProductEditor key={product.id + product.updated_at} product={product} categories={categories} translateAvailable={translationAvailable()} />;
}
