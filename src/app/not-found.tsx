import Link from "next/link";
import { readDisplayPreferences } from "@/lib/preferences/server";
import { PublicShell } from "@/components/layout/shells";

const copy = {
  ar: { title: "الصفحة غير موجودة", detail: "هذه الصفحة غير متاحة.", home: "العودة للرئيسية" },
  en: { title: "Page not found", detail: "This page is not available.", home: "Back to home" },
} as const;

export default async function NotFound() {
  const { locale } = await readDisplayPreferences();
  const text = copy[locale];
  return <PublicShell locale={locale}><section className="u-card">
    <h1 className="u-h1">{text.title}</h1><p className="u-b">{text.detail}</p>
    <Link className="u-btn p" href="/">{text.home}</Link>
  </section></PublicShell>;
}
