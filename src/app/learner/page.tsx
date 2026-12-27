import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { LearnerDashboard } from "@/components/portal/learner-dashboard";
import { readDisplayPreferences } from "@/lib/preferences/server";
export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["لوحة المتعلم", "Learner dashboard"], ["مساحة المتعلم الخاصة.", "Private learner workspace."]);
export default async function Page() { const { locale, theme } = await readDisplayPreferences(); return <PortalFrame locale={locale} theme={theme} role="learner" currentPath="/learner"><LearnerDashboard locale={locale} /></PortalFrame>; }
