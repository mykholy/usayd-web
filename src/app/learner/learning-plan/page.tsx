import { cookies } from "next/headers";
import { LearnerLearningPlan } from "@/components/portal/learner-learning-plan";
import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import type { Locale, Theme } from "@/lib/preferences/display";

export async function generateMetadata() {
  const cookieStore = await cookies();
  const locale: Locale = cookieStore.get("usayd_locale")?.value === "ar" ? "ar" : "en";
  return portalMeta(locale, ["خطة التعلم", "Learning Plan"], ["خطة التعلم الشخصية والأهداف", "Personalized learning plan and goals"]);
}

export default async function LearningPlanPage() {
  const cookieStore = await cookies();
  const locale: Locale = cookieStore.get("usayd_locale")?.value === "ar" ? "ar" : "en";
  const theme: Theme = cookieStore.get("usayd_theme")?.value === "dark" ? "dark" : "light";
  return (
    <PortalFrame locale={locale} theme={theme} role="learner" currentPath="/learner/learning-plan">
      <LearnerLearningPlan locale={locale} />
    </PortalFrame>
  );
}
