import { prelaunchMetadata } from "@/lib/publication/seo";
import { PublicShell } from "@/components/layout/shells";
import { PublicDisplaySettings } from "@/components/publication/display-settings";
import { readDisplayPreferences } from "@/lib/preferences/server";
import { TeacherDirectory } from "@/components/teachers/teacher-directory";

const copy = {
  ar: { home: "الرئيسية", title: "المعلمون" },
  en: { home: "Home", title: "Teachers" },
} as const;

export async function generateMetadata() {
  const { locale } = await readDisplayPreferences();
  return prelaunchMetadata(locale, {
    title: locale === "ar" ? "معلمو الأكاديمية" : "Academy Teachers",
    description: locale === "ar" ? "تصفح نخبة المعلمين المعتمدين في أكاديمية أُسَيْد." : "Browse elite verified teachers at Usayd Academy.",
  });
}

export default async function TeachersPage() {
  const { locale, theme } = await readDisplayPreferences();
  const c = copy[locale];

  return (
    <PublicShell
      locale={locale}
      preferences={<PublicDisplaySettings locale={locale} theme={theme} />}
      links={[
        { href: "/", label: c.home },
        { href: "/teachers", label: c.title, current: true },
      ]}
    >
      <div style={{ padding: "20px 0" }}>
        <TeacherDirectory initialTeachers={[]} locale={locale} />
      </div>
    </PublicShell>
  );
}
