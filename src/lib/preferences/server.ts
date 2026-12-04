import {cookies} from "next/headers";
import {LOCALE_COOKIE,THEME_COOKIE,parseLocale,parseTheme} from "./display";
export async function readDisplayPreferences() {
  const store=await cookies();
  const locale=parseLocale(store.get(LOCALE_COOKIE)?.value);
  return {locale,dir:locale==="ar"?"rtl" as const:"ltr" as const,theme:parseTheme(store.get(THEME_COOKIE)?.value)};
}
