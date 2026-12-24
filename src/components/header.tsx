"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Droplets } from "lucide-react";
import { useDict } from "@/components/dictionary-provider";
import { LanguageToggle } from "@/components/language-toggle";

export function Header() {
  const { dict, lang } = useDict();
  const pathname = usePathname();

  const items = [
    { href: "/", label: dict.nav.home, active: pathname === "/" },
    { href: "/map", label: dict.nav.map, active: pathname.startsWith("/map") || pathname.startsWith("/areas") },
    { href: "/report", label: dict.nav.report, active: pathname.startsWith("/report") },
    { href: "/tanker", label: dict.nav.tanker, active: pathname.startsWith("/tanker") },
    { href: "/admin", label: dict.nav.admin, active: pathname.startsWith("/admin") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-lg" aria-label={dict.meta.appName}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal text-white shadow-sm">
            <Droplets className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-lg font-extrabold tracking-tight text-ink">
              {lang === "ur" ? dict.meta.appNameUr : dict.meta.appName}
            </span>
            <span className="mt-0.5 hidden text-[11px] font-medium text-muted sm:block">
              {lang === "ur" ? dict.meta.appName : dict.meta.appNameUr}
            </span>
          </span>
        </Link>

        <nav aria-label={dict.nav.primaryNav} className="order-3 -mx-1 w-full overflow-x-auto sm:order-none sm:mx-0 sm:ms-auto sm:w-auto">
          <ul className="flex items-center gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center rounded-full px-3.5 text-sm font-semibold transition ${
                    item.active
                      ? "bg-teal text-white shadow-sm"
                      : "text-ink/80 hover:bg-teal-soft hover:text-teal"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ms-auto flex items-center gap-2 sm:ms-0">
          <LanguageToggle />
        </div>
      </div>
    </header>
  );
}
