import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { LearnerBookings } from "@/components/portal/learner-bookings";
import { readDisplayPreferences } from "@/lib/preferences/server";
export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["حجز الحصص", "Book a lesson"], ["استعراض المواعيد وحجز حصة.", "Browse slots and book a lesson."]);
export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<{ teacherId?: string; slotId?: string; slotStart?: string }>;
}) {
  const { locale, theme } = await readDisplayPreferences();
  const sp = searchParams ? await searchParams : undefined;
  return (
    <PortalFrame locale={locale} theme={theme} role="learner" currentPath="/learner/bookings">
      <LearnerBookings
        locale={locale}
        initialTeacherId={sp?.teacherId}
        initialSlotId={sp?.slotId}
        initialSlotStart={sp?.slotStart}
      />
    </PortalFrame>
  );
}
