"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { useDict } from "@/components/dictionary-provider";
import type { Lang } from "@/lib/types";

const LANG_KEY = "pani_aya_lang";

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { lang, dict, rtl } = useDict();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const switchTo: Lang = lang === "en" ? "ur" : "en";
  const label = switchTo === "ur" ? dict.nav.switchToUrdu : dict.nav.switchToEnglish;

  function toggle() {
    document.cookie = `${LANG_KEY}=${switchTo}; path=/; max-age=31536000; SameSite=Lax`;
    try {
      window.localStorage.setItem(LANG_KEY, switchTo);
    } catch {
      // ignore storage restrictions
    }
    const nextRtl = switchTo === "ur";
    document.documentElement.lang = switchTo;
    document.documentElement.dir = nextRtl ? "rtl" : "ltr";
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-label={label}
      title={label}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-2 text-sm font-semibold text-ink transition hover:border-teal hover:text-teal disabled:opacity-60 ${className}`}
    >
      <Languages className="h-4 w-4" aria-hidden="true" />
      <span className={switchTo === "ur" ? "font-urdu text-base leading-none" : ""}>
        {switchTo === "ur" ? dict.nav.urdu : dict.nav.english}
      </span>
      <span className="sr-only">{rtl ? "" : ""}</span>
    </button>
  );
}
