import { LiveKitClassroom } from "@/components/classroom/livekit-classroom";
import { readDisplayPreferences } from "@/lib/preferences/server";
import { prelaunchMetadata } from "@/lib/publication/seo";
import "@/styles/portal.css";
import "@/styles/classroom.css";

export async function generateMetadata() {
  const { locale } = await readDisplayPreferences();
  return prelaunchMetadata(locale, {
    title: locale === "ar" ? "الفصل المباشر" : "Live classroom",
    description:
      locale === "ar"
        ? "فصل مباشر عبر LiveKit دون تسجيل مع الحضور والتقييم وتقرير الحصة."
        : "LiveKit classroom with recording disabled, attendance, evaluation, and lesson report.",
  });
}

export default async function Page({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const [{ lessonId }, { locale, theme }] = await Promise.all([
    params,
    readDisplayPreferences(),
  ]);

  return <LiveKitClassroom lessonId={lessonId} locale={locale} theme={theme} />;
}
