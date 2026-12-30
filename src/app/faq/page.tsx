import { prelaunchMetadata } from "@/lib/publication/seo";
import { PublicShell } from "@/components/layout/shells";
import { PublicDisplaySettings } from "@/components/publication/display-settings";
import { readDisplayPreferences } from "@/lib/preferences/server";
import { FaqPage } from "@/components/public/faq-page";

export async function generateMetadata() {
  const { locale } = await readDisplayPreferences();
  return prelaunchMetadata(locale, {
    title: locale === "ar" ? "الأسئلة الشائعة" : "FAQ & Support",
    description: locale === "ar" ? "إجابات لأبرز الأسئلة والاستفسارات" : "Answers to frequent questions and support",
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
        { href: "/faq", label: locale === "ar" ? "الأسئلة الشائعة" : "FAQ", current: true },
      ]}
    >
      <FaqPage locale={locale} />
    </PublicShell>
  );
}
