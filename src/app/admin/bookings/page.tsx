import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { AdminBookingsManager } from "@/components/admin/admin-bookings-manager";
import { readDisplayPreferences } from "@/lib/preferences/server";

export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["إدارة الحجوزات", "Bookings & Live Lessons"], ["مراقبة الحجوزات والدروس المباشرة وجلسات التعلم.", "Monitor bookings, live lessons, and learning sessions."]);

export default async function Page() {
  const { locale, theme } = await readDisplayPreferences();
  return <PortalFrame locale={locale} theme={theme} role="admin" currentPath="/admin/bookings">
    <AdminBookingsManager locale={locale} />
  </PortalFrame>;
}
