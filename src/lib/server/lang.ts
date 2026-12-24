import "server-only";
import { cookies } from "next/headers";
import type { Lang } from "@/lib/types";

export const LANG_COOKIE = "pani_aya_lang";

/** Language chosen via the header toggle; stored in a cookie so server pages stay in sync. */
export async function getServerLang(): Promise<Lang> {
  const store = await cookies();
  return store.get(LANG_COOKIE)?.value === "ur" ? "ur" : "en";
}
