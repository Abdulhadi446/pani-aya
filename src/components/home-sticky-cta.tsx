"use client";

import Link from "next/link";
import { Droplets, Map } from "lucide-react";
import { useDict } from "@/components/dictionary-provider";

/** Mobile-only sticky action bar on the home page. */
export function HomeStickyCta() {
  const { dict } = useDict();
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 px-4 py-3 shadow-[0_-8px_24px_rgba(14,36,48,0.08)] backdrop-blur lg:hidden">
      <div className="mx-auto flex max-w-md items-center gap-2">
        <Link
          href="/report"
          className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-teal px-4 text-sm font-bold text-white shadow-sm transition hover:bg-teal-dark"
        >
          <Droplets className="h-4 w-4" aria-hidden="true" />
          {dict.home.ctaReport}
        </Link>
        <Link
          href="/map"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-card px-4 text-sm font-bold text-teal transition hover:border-teal"
        >
          <Map className="h-4 w-4" aria-hidden="true" />
          {dict.home.ctaMap}
        </Link>
      </div>
    </div>
  );
}
