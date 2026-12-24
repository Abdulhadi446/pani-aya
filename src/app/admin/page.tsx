import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { isAdminAuthenticated } from "@/lib/auth";
import { getDictionary } from "@/lib/dictionary";
import { getAdminData } from "@/lib/server/areas";
import { getServerLang } from "@/lib/server/lang";
import { getTankerQueueForAdmin } from "@/lib/server/tankers";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getServerLang();
  const dict = getDictionary(lang);
  return {
    title: `${dict.admin.dashboardTitle} — ${dict.meta.appName}`,
    description: dict.admin.dashboardSubtitle,
    robots: { index: false, follow: false },
  };
}

export default async function AdminPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  let data: Awaited<ReturnType<typeof getAdminData>> | null = null;
  let tankers: Awaited<ReturnType<typeof getTankerQueueForAdmin>> | null = null;
  try {
    [data, tankers] = await Promise.all([getAdminData(), getTankerQueueForAdmin()]);
  } catch {
    console.error("[admin] failed to load dashboard data");
  }

  if (!data) {
    const lang = await getServerLang();
    const dict = getDictionary(lang);
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-3xl border border-danger/30 bg-card p-6 text-center">
          <h1 className="text-xl font-extrabold text-ink">{dict.admin.loadFailed}</h1>
          <a
            href="/admin"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-teal px-5 text-sm font-bold text-white"
          >
            {dict.common.retry}
          </a>
        </div>
      </div>
    );
  }

  return (
    <AdminDashboard
      initialSummaries={data.summaries}
      initialReports={data.reports}
      initialStats={data.stats}
      initialTankers={
        tankers ?? { today: "", queue: [], mine: null, counts: { queued: 0, dispatched: 0, completed: 0 } }
      }
    />
  );
}
