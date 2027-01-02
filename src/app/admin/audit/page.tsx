import { readDisplayPreferences } from "@/lib/preferences/server";
import { portalMeta } from "@/components/portal/portal-frame";
import { AdminAuditClient } from "@/components/admin/admin-audit-client";

export const generateMetadata = async () => portalMeta(
  (await readDisplayPreferences()).locale,
  ["سجل التدقيق الإداري", "Admin Audit Trail"],
  ["سجل العمليات والتعديلات الإدارية الموثقة.", "Logged administrative actions and audit reasons."],
);

export default async function AdminAuditPage() {
  const { locale } = await readDisplayPreferences();
  return <AdminAuditClient locale={locale} />;
}
