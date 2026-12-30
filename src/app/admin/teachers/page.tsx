import { portalMeta } from "@/components/portal/portal-frame";
import { AdminTeachersManager } from "@/components/admin/admin-teachers-manager";
import { readDisplayPreferences } from "@/lib/preferences/server";

export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["إدارة المعلمين", "Teachers Management"], ["إدارة حسابات المعلمين والملفات والاعتماد.", "Manage teacher accounts, profiles, and approval status."]);

export default async function Page() {
  const { locale } = await readDisplayPreferences();
  return <AdminTeachersManager locale={locale} />;
}
