import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { TeacherSchedule } from "@/components/portal/teacher-schedule";
import { TeacherBulkAvailability } from "@/components/portal/teacher-bulk-availability";
import { TeacherLearnerProgress } from "@/components/portal/teacher-learner-progress";
import { TeacherLearningPlans } from "@/components/portal/teacher-learning-plans";
import { readDisplayPreferences } from "@/lib/preferences/server";
export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["جدول المعلم", "Teacher schedule"], ["جدول حصص المعلم وإدارة التقارير.", "Teacher lesson schedule and reports."]);
export default async function Page() {
  const { locale, theme } = await readDisplayPreferences();
  return (
    <PortalFrame locale={locale} theme={theme} role="teacher" currentPath="/teacher">
      <TeacherSchedule locale={locale} />
      <TeacherBulkAvailability locale={locale} />
      <TeacherLearningPlans locale={locale} />
      <TeacherLearnerProgress locale={locale} />
    </PortalFrame>
  );
}
