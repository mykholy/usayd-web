import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { AdminTeachersManager } from "@/components/admin/admin-teachers-manager";
import { readDisplayPreferences } from "@/lib/preferences/server";

export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["إدارة المعلمين", "Teachers Management"], ["إدارة حسابات المعلمين والملفات والاعتماد.", "Manage teacher accounts, profiles, and approval status."]);

export default async function Page() {
  const { locale, theme } = await readDisplayPreferences();
  return <PortalFrame locale={locale} theme={theme} role="admin" currentPath="/admin/teachers">
    <AdminTeachersManager locale={locale} />
  </PortalFrame>;
}
