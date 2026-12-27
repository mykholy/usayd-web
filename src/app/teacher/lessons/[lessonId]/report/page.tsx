import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { TeacherLessonReport } from "@/components/portal/teacher-lesson-report";
import { readDisplayPreferences } from "@/lib/preferences/server";
export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["محرر تقرير الحصة", "Lesson report editor"], ["تحرير وحفظ ونشر تقرير الحصة.", "Edit, save, and publish lesson report."]);
export default async function Page({ params }: { params: Promise<{ lessonId: string }> }) { const [{ lessonId }, { locale, theme }] = await Promise.all([params, readDisplayPreferences()]); return <PortalFrame locale={locale} theme={theme} role="teacher" currentPath="/teacher"><TeacherLessonReport lessonId={lessonId} locale={locale} /></PortalFrame>; }
