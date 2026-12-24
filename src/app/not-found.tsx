import Link from "next/link";
import { MapPinOff } from "lucide-react";
import { getDictionary } from "@/lib/dictionary";
import { getServerLang } from "@/lib/server/lang";

export default async function NotFound() {
  const lang = await getServerLang();
  const dict = getDictionary(lang);
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-soft text-amber-strong">
        <MapPinOff className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-4 text-sm font-extrabold uppercase tracking-wide text-amber-strong">404</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink">{dict.errors.area_not_found}</h1>
      <p className="mt-2 text-sm text-muted">{dict.home.ctaFinalBody}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link
          href="/"
          className="inline-flex min-h-12 items-center rounded-xl bg-teal px-5 text-sm font-bold text-white transition hover:bg-teal-dark"
        >
          {dict.nav.home}
        </Link>
        <Link
          href="/map"
          className="inline-flex min-h-12 items-center rounded-xl border border-line bg-card px-5 text-sm font-bold text-ink transition hover:border-teal hover:text-teal"
        >
          {dict.nav.map}
        </Link>
      </div>
    </div>
  );
}
