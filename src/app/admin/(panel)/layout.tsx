import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminAuthError, requireAdmin } from "@/lib/supabase/auth-server";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  // Middleware already guards /admin/*; this is defense in depth for every render.
  let email = "";
  try {
    const { user } = await requireAdmin();
    email = user.email ?? "";
  } catch (e) {
    if (e instanceof AdminAuthError) redirect(e.status === 401 ? "/admin/login" : "/admin/login?error=not_admin");
    throw e;
  }
  return (
    <div className="min-h-svh bg-surface">
      <AdminNav email={email} />
      <div className="mx-auto max-w-[1280px] px-4 pt-6 pb-24 md:px-6 md:py-8">{children}</div>
    </div>
  );
}
