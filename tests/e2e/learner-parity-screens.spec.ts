import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import axe from "axe-core";

const profile = { id: "user-1", name: "Ahmed Learner", email: "ahmed@example.invalid", locale: "ar", timezone: "Africa/Cairo", roles: ["learner"], verification_status: "verified" };
const timezones = [{ id: "Africa/Cairo", city_label_ar: "القاهرة", city_label_en: "Cairo", utc_offset_now: "+02:00" }, { id: "Asia/Riyadh", city_label_ar: "الرياض", city_label_en: "Riyadh", utc_offset_now: "+03:00" }];
const payments = [{ id: "pay-1", user_id: "user-1", subscription_id: "sub-1", amount_minor: 50000, currency_code: "EGP", status: "succeeded", provider: "sandbox", created_at: "2026-12-01T00:00:00Z" }];
const receipt = { receipt_number: "RCP-001", transaction_id: "pay-1", amount_minor: 50000, currency_code: "EGP", paid_at: "2026-12-01T00:01:00Z", items: [{ description: "Quran 4 Lessons", amount_minor: 50000 }], is_sandbox: true };
const credits = [{ id: "cred-1", subscription_id: "sub-1", change_amount: 4, balance_after: 4, reason: "subscription_started", created_at: "2026-12-01T00:00:00Z" }];
const plan = { id: 1, user_id: 1, title: "Quran Memorization Plan", status: "active", curriculum_level: "Level 1", goals: "Memorize Surah Al-Baqarah", notes: "Regular practice", revision: 0 };
const sub = { id: "sub-1", plan_code: "quran-4", status: "active", credits_remaining: 4, currency_code: "EGP", current_period_start: "2026-12-01T00:00:00Z", current_period_end: "2027-01-01T00:00:00Z" };

const ok = (b: unknown, s = 200) => ({ status: s, contentType: "application/json", body: JSON.stringify(b) });
const audit = async (p: Page) => {
  await p.addScriptTag({ content: axe.source });
  const r = await p.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }));
  expect(r.violations.map((v) => v.id)).toEqual([]);
};
const seed = (c: BrowserContext, url: string, l: "ar" | "en", t: "light" | "dark") =>
  c.addCookies([{ name: "usayd_locale", value: l, url }, { name: "usayd_theme", value: t, url }, { name: "XSRF-TOKEN", value: "xsrf-fx", url }]);

for (const locale of ["ar", "en"] as const) {
  test(`learner parity screens (${locale})`, async ({ page, context, baseURL }) => {
    const ar = locale === "ar", theme = ar ? "light" : "dark";
    await seed(context, baseURL!, locale, theme);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });

    let prefKey: string | null = null, planKey: string | null = null;
    await page.route("**/api/v1/me", (r) => r.fulfill(ok({ data: profile })));
    await page.route("**/api/v1/public/timezones*", (r) => r.fulfill(ok({ data: timezones })));
    await page.route("**/api/v1/me/preferences", async (r) => r.request().method() === "PATCH" ? (prefKey = await r.request().headerValue("idempotency-key"), r.fulfill(ok({ data: { locale, timezone_id: "Asia/Riyadh" } }))) : r.fulfill(ok({ data: { locale, timezone_id: "Africa/Cairo" } })));
    await page.route("**/api/v1/me/payments", (r) => r.fulfill(ok({ data: payments })));
    await page.route("**/api/v1/subscriptions", (r) => r.fulfill(ok({ data: [sub] })));
    await page.route("**/api/v1/subscriptions/sub-1/credit-history", (r) => r.fulfill(ok({ data: credits })));
    await page.route("**/api/v1/payments/pay-1", (r) => r.fulfill(ok({ data: payments[0] })));
    await page.route("**/api/v1/payments/pay-1/receipt", (r) => r.fulfill(ok({ data: receipt })));
    await page.route("**/api/v1/learning-plans/1", async (r) => r.request().method() === "PUT" ? (planKey = await r.request().headerValue("idempotency-key"), r.fulfill(ok({ data: { ...plan, goals: "Updated goals" } }))) : r.fulfill(ok({ data: plan })));

    // Test profile page
    await page.goto("/learner/profile");
    await expect(page.getByText("Ahmed Learner")).toBeVisible();
    await page.getByRole("button", { name: ar ? "حفظ التفضيلات" : "Save Preferences" }).click();
    await expect(page.getByRole("status").filter({ hasText: ar ? "تم تحديث التفضيلات" : "updated" })).toBeVisible();
    expect(prefKey).toMatch(/^usayd-/);
    await audit(page);

    // Test payments page
    await page.goto("/learner/payments");
    await expect(page.getByText("RCP-001")).toBeVisible();
    await page.getByRole("button", { name: ar ? "عرض الإيصال" : "View Receipt" }).click();
    await expect(page.getByText("Official Payment Receipt")).toBeVisible();
    await page.getByRole("button", { name: ar ? "إغلاق" : "Close" }).click();
    await audit(page);

    // Test learning plan page
    await page.goto("/learner/learning-plan");
    await expect(page.getByText("Quran Memorization Plan")).toBeVisible();
    await page.getByRole("button", { name: ar ? "حفظ التعديلات" : "Save Changes" }).click();
    await expect(page.getByRole("status").filter({ hasText: ar ? "تم تحديث خطة التعلم" : "updated" })).toBeVisible();
    expect(planKey).toMatch(/^usayd-/);
    await audit(page);
  });
}
