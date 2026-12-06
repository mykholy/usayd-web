"use client";

import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { Locale } from "../../lib/preferences/display";

const LocaleContext = createContext<Locale>("ar");

export function LayoutLocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLayoutLocale() {
  return useContext(LocaleContext);
}
