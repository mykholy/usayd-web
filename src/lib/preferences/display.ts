export type Locale = "ar" | "en";
export type Theme = "auto" | "light" | "dark";
export const LOCALE_COOKIE = "usayd_locale";
export const THEME_COOKIE = "usayd_theme";
export function parseLocale(value: unknown): Locale {
  return value === "en" ? "en" : "ar";
}
export function parseTheme(value: unknown): Theme {
  return value === "light" || value === "dark" ? value : "auto";
}
export function isLocale(value: unknown): value is Locale {
  return value === "ar" || value === "en";
}
export function isTheme(value: unknown): value is Theme {
  return value === "auto" || value === "light" || value === "dark";
}
export const messages = {
  ar: { title:"أكاديمية أُسَيْد", closed:"التسجيل غير متاح حالياً.", language:"لغة الواجهة", theme:"المظهر", auto:"تلقائي", light:"فاتح", dark:"داكن" },
  en: { title:"Usayd Academy", closed:"Registration is currently closed.", language:"Interface language", theme:"Appearance", auto:"Auto", light:"Light", dark:"Dark" },
} as const;
