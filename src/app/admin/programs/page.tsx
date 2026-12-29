import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { AdminProgramsManager } from "@/components/admin/admin-programs-manager";
import { readDisplayPreferences } from "@/lib/preferences/server";

export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["إدارة البرامج والباقات", "Programs & Pricing CMS"], ["إدارة البرامج التعليمية وباقات الأسعار والأسواق.", "Manage educational programs, pricing plans, and market pricing."]);

export default async function Page() {
  const { locale, theme } = await readDisplayPreferences();
  return <PortalFrame locale={locale} theme={theme} role="admin" currentPath="/admin/programs">
    <AdminProgramsManager locale={locale} />
  </PortalFrame>;
}
