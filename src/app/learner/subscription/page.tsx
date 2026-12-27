import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { LearnerSubscription } from "@/components/portal/learner-subscription";
import { readDisplayPreferences } from "@/lib/preferences/server";
export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["الاشتراك والتسعير", "Subscription & pricing"], ["ملخص الاشتراك وعرض السعر.", "Subscription and quote review."]);
export default async function Page() { const { locale, theme } = await readDisplayPreferences(); return <PortalFrame locale={locale} theme={theme} role="learner" currentPath="/learner/subscription"><LearnerSubscription locale={locale} /></PortalFrame>; }
