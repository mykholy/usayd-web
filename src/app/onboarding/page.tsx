import { readDisplayPreferences } from "@/lib/preferences/server";
import { OnboardingFlow } from "@/components/auth/onboarding-flow";
import { AuthShell } from "@/components/layout/shells";

export default async function OnboardingPage() {
  const { locale } = await readDisplayPreferences();
  return (
    <AuthShell locale={locale}>
      <OnboardingFlow initialLocale={locale} />
    </AuthShell>
  );
}
