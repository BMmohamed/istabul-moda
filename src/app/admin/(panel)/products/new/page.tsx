import { ProductEditor } from "@/components/admin/ProductEditor";
import { listAdminCategories } from "@/lib/admin/data";
import { translationAvailable } from "@/lib/admin/translate";
import { requireAdmin } from "@/lib/supabase/auth-server";

export default async function NewProductPage() {
  const { sb } = await requireAdmin();
  const categories = await listAdminCategories(sb);
  return <ProductEditor product={null} categories={categories} translateAvailable={translationAvailable()} />;
}
