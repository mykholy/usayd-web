import { prelaunchMetadata } from "@/lib/publication/seo";
import { PublicShell } from "@/components/layout/shells";
import { PublicDisplaySettings } from "@/components/publication/display-settings";
import { readDisplayPreferences } from "@/lib/preferences/server";
import { HowItWorksPage } from "@/components/public/how-it-works-page";

export async function generateMetadata() {
  const { locale } = await readDisplayPreferences();
  return prelaunchMetadata(locale, {
    title: locale === "ar" ? "كيف تعمل الأكاديمية" : "How It Works",
    description: locale === "ar" ? "رحلتك في تعلم القرآن والعربية خطوة بخطوة" : "Your step-by-step journey in learning Quran & Arabic",
  });
}

export default async function Page() {
  const { locale, theme } = await readDisplayPreferences();

  return (
    <PublicShell
      locale={locale}
      preferences={<PublicDisplaySettings locale={locale} theme={theme} />}
      links={[
        { href: "/", label: locale === "ar" ? "الرئيسية" : "Home" },
        { href: "/how-it-works", label: locale === "ar" ? "كيف تعمل الأكاديمية" : "How It Works", current: true },
      ]}
    >
      <HowItWorksPage locale={locale} />
    </PublicShell>
  );
}
