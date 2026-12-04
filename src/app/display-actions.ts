"use server";
import {cookies} from "next/headers";
import {LOCALE_COOKIE,THEME_COOKIE,isLocale,isTheme} from "@/lib/preferences/display";
const options={httpOnly:true,sameSite:"lax" as const,secure:process.env.NODE_ENV==="production",path:"/",maxAge:60*60*24*365};
export async function setLocale(form:FormData) {
  const locale=form.get("locale");
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE,locale,options);
}
export async function setTheme(form:FormData) {
  const theme=form.get("theme");
  if (!isTheme(theme)) return;
  (await cookies()).set(THEME_COOKIE,theme,options);
}
