"use client";

import { createContext, useContext, type ReactNode } from "react";
import { isRtl, type Dictionary } from "@/lib/dictionary";
import type { Lang } from "@/lib/types";

type DictContextValue = {
  lang: Lang;
  dict: Dictionary;
  rtl: boolean;
};

const DictContext = createContext<DictContextValue | null>(null);

export function DictionaryProvider({
  lang,
  dict,
  children,
}: {
  lang: Lang;
  dict: Dictionary;
  children: ReactNode;
}) {
  return (
    <DictContext.Provider value={{ lang, dict, rtl: isRtl(lang) }}>{children}</DictContext.Provider>
  );
}

export function useDict(): DictContextValue {
  const ctx = useContext(DictContext);
  if (!ctx) throw new Error("useDict must be used inside DictionaryProvider");
  return ctx;
}
