import { CategoriesManager } from "@/components/admin/CategoriesManager";
import { listAdminCategories } from "@/lib/admin/data";
import { translationAvailable } from "@/lib/admin/translate";
import { requireAdmin } from "@/lib/supabase/auth-server";

export default async function AdminCategoriesPage() {
  const { sb } = await requireAdmin();
  const categories = await listAdminCategories(sb);
  return <CategoriesManager categories={categories} translateAvailable={translationAvailable()} />;
}
