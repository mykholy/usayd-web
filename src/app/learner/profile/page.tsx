import { cookies } from "next/headers";
import { LearnerProfile } from "@/components/portal/learner-profile";
import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import type { Locale, Theme } from "@/lib/preferences/display";

export async function generateMetadata() {
  const cookieStore = await cookies();
  const locale: Locale = cookieStore.get("usayd_locale")?.value === "ar" ? "ar" : "en";
  return portalMeta(locale, ["الملف الشخصي", "Profile"], ["إدارة بياناتك الشخصية وتفضيلاتك", "Manage your profile and preferences"]);
}

export default async function ProfilePage() {
  const cookieStore = await cookies();
  const locale: Locale = cookieStore.get("usayd_locale")?.value === "ar" ? "ar" : "en";
  const theme: Theme = cookieStore.get("usayd_theme")?.value === "dark" ? "dark" : "light";
  return (
    <PortalFrame locale={locale} theme={theme} role="learner" currentPath="/learner/profile">
      <LearnerProfile locale={locale} />
    </PortalFrame>
  );
}
