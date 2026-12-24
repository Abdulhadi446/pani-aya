"use client";

import Link from "next/link";
import { Droplets } from "lucide-react";
import { useDict } from "@/components/dictionary-provider";

export function Footer() {
  const { dict, lang } = useDict();
  return (
    <footer className="mt-14 border-t border-line bg-card/70">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 md:grid-cols-[1.2fr_1fr]">
        <div>
          <div className="flex items-center gap-2 text-ink">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal text-white">
              <Droplets className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-extrabold">{lang === "ur" ? dict.meta.appNameUr : dict.meta.appName}</span>
            <span className="text-sm text-muted">· {dict.meta.tagline}</span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted">{dict.footer.disclaimer}</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">{dict.footer.official}</p>
        </div>
        <div className="space-y-2 text-sm leading-relaxed text-muted">
          <p>{dict.footer.aiNote}</p>
          <p>{dict.footer.privacyNote}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs">
            <Link href="/map" className="inline-flex min-h-8 items-center font-semibold text-teal hover:underline">
              {dict.nav.map}
            </Link>
            <Link href="/report" className="inline-flex min-h-8 items-center font-semibold text-teal hover:underline">
              {dict.nav.report}
            </Link>
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-8 items-center hover:underline"
            >
              © OpenStreetMap contributors
            </a>
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-8 items-center hover:underline"
            >
              Open-Meteo
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
