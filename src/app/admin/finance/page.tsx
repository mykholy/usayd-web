import { portalMeta } from "@/components/portal/portal-frame";
import { AdminFinanceManager } from "@/components/admin/admin-finance-manager";
import { readDisplayPreferences } from "@/lib/preferences/server";

export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["إدارة المالية والمدفوعات", "Finance & Payments"], ["إدارة الاشتراكات والمدفوعات وقرارات الاسترداد المالي.", "Manage subscriptions, payments, and financial refund decisions."]);

export default async function Page() {
  const { locale } = await readDisplayPreferences();
  return <AdminFinanceManager locale={locale} />;
}
