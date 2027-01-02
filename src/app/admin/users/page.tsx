import { readDisplayPreferences } from "@/lib/preferences/server";
import { AdminUsersManager } from "@/components/admin/admin-users-manager";
import { portalMeta } from "@/components/portal/portal-frame";

export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["إدارة المستخدمين", "Users & Staff Management"], ["دليل المستخدمين والصلاحيات وملف المتعلم الشامل.", "User directory, permissions, and Learner 360."]);

export default async function Page() {
  const { locale } = await readDisplayPreferences();
  return <AdminUsersManager locale={locale} />;
}
