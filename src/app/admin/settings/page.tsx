import { readDisplayPreferences } from "@/lib/preferences/server";
import { AdminConsole } from "@/components/portal/admin-console";
import { portalMeta } from "@/components/portal/portal-frame";

export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["إعدادات النظام وأعلام الميزات", "System Settings & Feature Flags"], ["إدارة أعلام الميزات ومقاييس الطوابير.", "Manage runtime feature flags and queue metrics."]);

export default async function Page() {
  const { locale } = await readDisplayPreferences();
  return <div className="u-portal-stack">
    <AdminConsole locale={locale} />
  </div>;
}
