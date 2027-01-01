import { prelaunchMetadata } from "@/lib/publication/seo";
import { PublicShell } from "@/components/layout/shells";
import { PublicDisplaySettings } from "@/components/publication/display-settings";
import { readDisplayPreferences } from "@/lib/preferences/server";
import { createMvpClient, type Market, type PricingPlan, type Program } from "@/lib/api/mvp-client";
import { PricingPage } from "@/components/public/pricing-page";

export async function generateMetadata() {
  const { locale } = await readDisplayPreferences();
  return prelaunchMetadata(locale, {
    title: locale === "ar" ? "الأسعار والباقات" : "Pricing & Plans",
    description: locale === "ar" ? "خطط تعلم مرنة ومدروسة" : "Flexible and transparent learning plans",
  });
}

export default async function Page() {
  const { locale, theme } = await readDisplayPreferences();
  const client = createMvpClient({ locale, baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000" });

  let markets: Market[] = [];
  let plans: PricingPlan[] = [];
  let programs: Program[] = [];

  try {
    const [mRes, pRes, prRes] = await Promise.all([
      client.listMarkets(),
      client.listPricing(),
      client.listPrograms(),
    ]);
    markets = mRes?.data ?? [];
    plans = pRes?.data ?? [];
    programs = prRes?.data ?? [];
  } catch {
    // Graceful fallback for prelaunch environment
  }

  return (
    <PublicShell
      locale={locale}
      preferences={<PublicDisplaySettings locale={locale} theme={theme} />}
      links={[
        { href: "/", label: locale === "ar" ? "الرئيسية" : "Home" },
        { href: "/pricing", label: locale === "ar" ? "الأسعار" : "Pricing", current: true },
      ]}
    >
      <PricingPage locale={locale} markets={markets} plans={plans} programs={programs} />
    </PublicShell>
  );
}
