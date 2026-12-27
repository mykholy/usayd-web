import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { LearnerLessonDetail } from "@/components/portal/learner-lesson-detail";
import { readDisplayPreferences } from "@/lib/preferences/server";
export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["تفاصيل الحصة", "Lesson details"], ["نافذة الدخول وتقرير الحصة.", "Join window and lesson report."]);
export default async function Page({ params }: { params: Promise<{ lessonId: string }> }) { const [{ lessonId }, { locale, theme }] = await Promise.all([params, readDisplayPreferences()]); return <PortalFrame locale={locale} theme={theme} role="learner" currentPath="/learner"><LearnerLessonDetail lessonId={lessonId} locale={locale} /></PortalFrame>; }
