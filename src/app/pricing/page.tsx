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
  const baseUrl = process.env.USAYD_API_UPSTREAM_ORIGIN || process.env.NEXT_PUBLIC_API_BASE_URL;

  let markets: Market[] = [];
  let plans: PricingPlan[] = [];
  let programs: Program[] = [];

  if (baseUrl) {
    const client = createMvpClient({ locale, baseUrl });
    const [mRes, pRes, prRes] = await Promise.allSettled([
      client.listMarkets(),
      client.listPricing(),
      client.listPrograms(),
    ]);
    if (mRes.status === "fulfilled") markets = mRes.value?.data ?? [];
    if (pRes.status === "fulfilled") plans = pRes.value?.data ?? [];
    if (prRes.status === "fulfilled") programs = prRes.value?.data ?? [];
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
