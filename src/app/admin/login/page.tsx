import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminLoginPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const error = sp.error === "not_admin" ? "not_admin" : undefined;
  return (
    <div className="grid min-h-svh place-items-center bg-ink px-4 py-10">
      <LoginForm next={next} initialError={error} />
    </div>
  );
}
