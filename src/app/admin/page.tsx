import { readDisplayPreferences } from "@/lib/preferences/server";
import { AdminExecutiveDashboard } from "@/components/admin/admin-executive-dashboard";
import { portalMeta } from "@/components/portal/portal-frame";

export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["لوحة القيادة التنفيذية للإدارة", "Executive Operations Dashboard"], ["مؤشرات الأداء الرئيسية والملخص التشغيلي الشامل.", "Key performance indicators and operational summary."]);

export default async function Page() {
  const { locale } = await readDisplayPreferences();
  return <AdminExecutiveDashboard locale={locale} />;
}
