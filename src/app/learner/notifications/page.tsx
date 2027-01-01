import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { LearnerNotifications } from "@/components/portal/learner-notifications";
import { readDisplayPreferences } from "@/lib/preferences/server";

export const generateMetadata = async () =>
  portalMeta(
    (await readDisplayPreferences()).locale,
    ["الإشعارات", "Notifications"],
    ["تنبيهات الحصص والتقارير.", "Lesson reminders and report alerts."],
  );

export default async function Page() {
  const { locale, theme } = await readDisplayPreferences();
  return (
    <PortalFrame locale={locale} theme={theme} role="learner" currentPath="/learner/notifications">
      <LearnerNotifications locale={locale} />
    </PortalFrame>
  );
}
