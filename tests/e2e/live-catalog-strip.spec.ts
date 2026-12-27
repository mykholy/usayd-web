import { test, expect } from "@playwright/test";
import axe from "axe-core";

const seededPrograms = {
  ar: [
    { id: 1, slug: "quran-memorization", title: "حفظ القرآن الكريم", summary: "برنامج فردي متدرج لحفظ القرآن الكريم ومراجعته مع معلمين مجازين.", level: "all_levels", audience: "adult", duration_minutes: 45 },
    { id: 2, slug: "tajweed", title: "التجويد وإتقان التلاوة", summary: "تصحيح مخارج الحروف وتطبيق أحكام التجويد عملياً في جلسات فردية.", level: "beginner", audience: "adult", duration_minutes: 45 },
    { id: 3, slug: "arabic", title: "اللغة العربية للقرآن", summary: "تأسيس عملي في القراءة والمفردات والتراكيب العربية لفهم النص القرآني.", level: "beginner", audience: "adult", duration_minutes: 45 },
  ],
  en: [
    { id: 1, slug: "quran-memorization", title: "Quran Memorization", summary: "Structured 1:1 Quran memorization and revision track with certified teachers.", level: "all_levels", audience: "adult", duration_minutes: 45 },
    { id: 2, slug: "tajweed", title: "Tajweed & Recitation Mastery", summary: "Practical articulation and Tajweed mastery through focused 1:1 recitation sessions.", level: "beginner", audience: "adult", duration_minutes: 45 },
    { id: 3, slug: "arabic", title: "Arabic for Quran", summary: "Foundational Arabic reading, vocabulary, and grammar geared toward Quran comprehension.", level: "beginner", audience: "adult", duration_minutes: 45 },
  ],
} as const;

const seededPricing = [
  { code: "eg-arabic-monthly", market_code: "EG", program_slug: "arabic", name: "Arabic Monthly (Egypt)", currency_code: "EGP", unit_amount_minor: 95000, fraction_digits: 2, lessons_per_month: 8, billing_period: "monthly" },
  { code: "eg-tajweed-monthly", market_code: "EG", program_slug: "tajweed", name: "Tajweed Monthly (Egypt)", currency_code: "EGP", unit_amount_minor: 100000, fraction_digits: 2, lessons_per_month: 8, billing_period: "monthly" },
  { code: "eg-quran-monthly", market_code: "EG", program_slug: "quran-memorization", name: "Quran Memorization Monthly (Egypt)", currency_code: "EGP", unit_amount_minor: 120000, fraction_digits: 2, lessons_per_month: 8, billing_period: "monthly" },
];

for (const locale of ["ar", "en"] as const) {
  test(`live catalog strip renders seeded programs and EGP prices cleanly (${locale})`, async ({ page, context, baseURL }) => {
    if (!baseURL) throw Error("Missing test origin");
    await context.addCookies([
      { name: "usayd_locale", value: locale, url: baseURL },
      { name: "usayd_theme", value: "light", url: baseURL },
    ]);
    await page.route("**/api/v1/programs", (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: seededPrograms[locale], meta: { locale, total: 3 } }) }),
    );
    await page.route("**/api/v1/public/pricing", (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: seededPricing, meta: { locale, count: 3 } }) }),
    );

    await page.goto("/programs");
    await expect(page.locator(".live-catalog-card")).toHaveCount(3);
    await expect(page.locator(".live-catalog-section")).toContainText("950.00 EGP");
    await expect(page.locator(".live-catalog-section")).toContainText("1000.00 EGP");
    await expect(page.locator(".live-catalog-section")).toContainText("1200.00 EGP");
    await page.addScriptTag({ content: axe.source });
    const result = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
}
