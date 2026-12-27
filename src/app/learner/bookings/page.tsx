import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { LearnerBookings } from "@/components/portal/learner-bookings";
import { readDisplayPreferences } from "@/lib/preferences/server";
export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["حجز الحصص", "Book a lesson"], ["استعراض المواعيد وحجز حصة.", "Browse slots and book a lesson."]);
export default async function Page() { const { locale, theme } = await readDisplayPreferences(); return <PortalFrame locale={locale} theme={theme} role="learner" currentPath="/learner/bookings"><LearnerBookings locale={locale} /></PortalFrame>; }
