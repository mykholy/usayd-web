import { readDisplayPreferences } from "@/lib/preferences/server";
import { AdminShell } from "@/components/admin/admin-shell";
import { portalMeta } from "@/components/portal/portal-frame";

export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["لوحة تحكم الإدارة", "Admin Control Center"], ["إدارة العمليات والمستخدمين والمالية.", "Manage operations, users, and finance."]);

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { locale, theme } = await readDisplayPreferences();
  return <AdminShell locale={locale} theme={theme}>{children}</AdminShell>;
}
