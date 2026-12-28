import { test, expect } from "@playwright/test";
import axe from "axe-core";

const detailByLocale = {
  ar: {
    id: 1,
    slug: "quran-memorization",
    title: "حفظ القرآن الكريم",
    summary: "برنامج فردي متدرج.",
    description: "خطة حفظ ومراجعة أسبوعية مع معلم مجاز.",
    level: "all_levels",
    audience: "adult",
    duration_minutes: 45,
    pricing_plans: [{ code: "eg-quran-monthly", market_code: "EG", program_slug: "quran-memorization", name: "Quran Monthly", currency_code: "EGP", unit_amount_minor: 120000, fraction_digits: 2, lessons_per_month: 8, billing_period: "monthly" }],
  },
  en: {
    id: 1,
    slug: "quran-memorization",
    title: "Quran Memorization",
    summary: "Structured 1:1 track.",
    description: "Weekly memorization and revision plan with a certified teacher.",
    level: "all_levels",
    audience: "adult",
    duration_minutes: 45,
    pricing_plans: [{ code: "eg-quran-monthly", market_code: "EG", program_slug: "quran-memorization", name: "Quran Monthly", currency_code: "EGP", unit_amount_minor: 120000, fraction_digits: 2, lessons_per_month: 8, billing_period: "monthly" }],
  },
} as const;

for (const locale of ["ar", "en"] as const) {
  test(`live program detail panel renders API plan and passes axe (${locale})`, async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: "usayd_locale", value: locale, url: baseURL! },
      { name: "usayd_theme", value: "light", url: baseURL! },
    ]);
    await page.route("**/api/v1/programs/quran-memorization", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: detailByLocale[locale] }) }),
    );
    await page.goto("/programs/quran-memorization");
    await expect(page.locator("#live-detail-heading")).toBeVisible();
    await expect(page.locator(".live-catalog-price")).toContainText("1200.00 EGP");
    await page.addScriptTag({ content: axe.source });
    const res = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
    expect(res.violations.map((v) => v.id)).toEqual([]);
  });
}
