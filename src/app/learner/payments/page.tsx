import { cookies } from "next/headers";
import { LearnerPayments } from "@/components/portal/learner-payments";
import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import type { Locale, Theme } from "@/lib/preferences/display";

export async function generateMetadata() {
  const cookieStore = await cookies();
  const locale: Locale = cookieStore.get("usayd_locale")?.value === "ar" ? "ar" : "en";
  return portalMeta(locale, ["المدفوعات وسجل الائتمان", "Payments & Credit"], ["سجل المدفوعات والإيصالات", "Payment history and receipts"]);
}

export default async function PaymentsPage() {
  const cookieStore = await cookies();
  const locale: Locale = cookieStore.get("usayd_locale")?.value === "ar" ? "ar" : "en";
  const theme: Theme = cookieStore.get("usayd_theme")?.value === "dark" ? "dark" : "light";
  return (
    <PortalFrame locale={locale} theme={theme} role="learner" currentPath="/learner/payments">
      <LearnerPayments locale={locale} />
    </PortalFrame>
  );
}
