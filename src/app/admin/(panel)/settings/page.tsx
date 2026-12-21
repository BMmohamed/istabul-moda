import { SettingsForm } from "@/components/admin/SettingsForm";
import { getAdminSettings } from "@/lib/admin/data";
import { requireAdmin } from "@/lib/supabase/auth-server";

export default async function AdminSettingsPage() {
  const { sb } = await requireAdmin();
  // Live row (not the 60 s storefront cache) so the form always shows what is saved.
  const settings = await getAdminSettings(sb);
  return <SettingsForm initial={settings} />;
}
