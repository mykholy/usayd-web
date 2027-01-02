import { test, expect } from "@playwright/test";
import axe from "axe-core";

test.describe("Admin Domain Modules E2E (USYD-592/596/600/604)", () => {
  test("renders admin domain modules successfully with axe accessibility audit", async ({ page, context, baseURL }) => {
    if (baseURL) {
      await context.addCookies([
        { name: "usayd_locale", value: "en", url: baseURL },
        { name: "usayd_theme", value: "light", url: baseURL },
      ]);
    }

    // Mock 0.18.0 admin resource endpoints
    await page.route("**/api/v1/admin/teachers*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, display_name_en: "Sheikh Ahmed", display_name_ar: "الشيخ أحمد", bio_en: "Quran Teacher", bio_ar: "معلم قرآن", languages: ["Arabic", "English"], is_published: true }] }) }));
    await page.route("**/api/v1/admin/programs*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, title_en: "Quran Memorization", title_ar: "تحفيظ القرآن", level: "beginner", is_published: true }] }) }));
    await page.route("**/api/v1/admin/pricing-plans*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, code: "quran-4", name_en: "Monthly Plan", name_ar: "الباقة الشهرية", unit_amount_minor: 40000, is_active: true }] }) }));
    await page.route("**/api/v1/admin/bookings*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, learner_id: 2, teacher_id: 1, status: "confirmed", starts_at: "2026-12-28T10:00:00Z" }] }) }));
    await page.route("**/api/v1/admin/subscriptions*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, plan_code: "quran-4", status: "active", credits_remaining: 4 }] }) }));
    await page.route("**/api/v1/admin/payments*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, amount_minor: 40000, status: "succeeded", refund_status: "requested" }] }) }));

    await page.goto("/admin/teachers");
    await expect(page.locator("body")).toContainText("Teachers Management");
    await page.addScriptTag({ content: axe.source });
    const res1 = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
    expect(res1.violations).toEqual([]);

    await page.goto("/admin/programs");
    await expect(page.locator("body")).toContainText("Programs & Pricing CMS");
    await page.addScriptTag({ content: axe.source });
    const res2 = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
    expect(res2.violations).toEqual([]);

    await page.goto("/admin/bookings");
    await expect(page.locator("body")).toContainText("Bookings & Live Lessons Operations");
    await page.addScriptTag({ content: axe.source });
    const res3 = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
    expect(res3.violations).toEqual([]);

    await page.goto("/admin/finance");
    await expect(page.locator("body")).toContainText("Sandbox");
    await page.addScriptTag({ content: axe.source });
    const res4 = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
    expect(res4.violations).toEqual([]);
  });
});
