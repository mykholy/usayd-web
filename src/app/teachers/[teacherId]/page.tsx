import { prelaunchMetadata } from "@/lib/publication/seo";
import { PublicShell } from "@/components/layout/shells";
import { PublicDisplaySettings } from "@/components/publication/display-settings";
import { readDisplayPreferences } from "@/lib/preferences/server";
import { createTeachersClient, type Teacher } from "@/lib/api/teachers-client";
import { TeacherDetailAvailability } from "@/components/teachers/teacher-detail-availability";

type PageProps = {
  params: Promise<{ teacherId: string }>;
};

const copy = {
  ar: { home: "الرئيسية", teachers: "المعلمون", profile: "ملف المعلم" },
  en: { home: "Home", teachers: "Teachers", profile: "Teacher Profile" },
} as const;

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await readDisplayPreferences();
  const { teacherId } = await params;
  return prelaunchMetadata(locale, {
    title: locale === "ar" ? `معلم #${teacherId} - أكاديمية أُسَيْد` : `Teacher #${teacherId} - Usayd Academy`,
    description: locale === "ar" ? "عرض تفاصيل المعلم والمواعيد المتاحة للحجز." : "View teacher profile and upcoming availability slots.",
  });
}

export default async function TeacherDetailPage({ params }: PageProps) {
  const { locale, theme } = await readDisplayPreferences();
  const { teacherId } = await params;
  const c = copy[locale];

  let initialTeacher: Teacher | undefined = undefined;
  try {
    const client = createTeachersClient({ locale });
    const res = await client.listTeachers();
    initialTeacher = res.data.find((t) => String(t.id) === String(teacherId));
  } catch {
    initialTeacher = undefined;
  }

  return (
    <PublicShell
      locale={locale}
      preferences={<PublicDisplaySettings locale={locale} theme={theme} />}
      links={[
        { href: "/", label: c.home },
        { href: "/teachers", label: c.teachers },
        { href: `/teachers/${teacherId}`, label: c.profile, current: true },
      ]}
    >
      <div style={{ padding: "20px 0" }}>
        <TeacherDetailAvailability teacherId={teacherId} initialTeacher={initialTeacher} locale={locale} />
      </div>
    </PublicShell>
  );
}
