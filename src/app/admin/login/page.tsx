import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/login-form";
import { isAdminAuthenticated } from "@/lib/auth";
import { getDictionary } from "@/lib/dictionary";
import { getServerLang } from "@/lib/server/lang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getServerLang();
  const dict = getDictionary(lang);
  return {
    title: `${dict.admin.loginTitle} — ${dict.meta.appName}`,
    description: dict.admin.loginSubtitle,
    robots: { index: false, follow: false },
  };
}

export default async function AdminLoginPage() {
  if (await isAdminAuthenticated()) redirect("/admin");
  return <AdminLoginForm />;
}
