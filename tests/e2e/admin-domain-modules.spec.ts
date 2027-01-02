import { test, expect } from "@playwright/test";
import axe from "axe-core";

test.describe("Admin Domain Modules E2E (USYD-592/596/600/604)", () => {
  test("renders admin domain modules successfully with axe accessibility audit", async ({ page, context, baseURL }) => {
    if (baseURL) {
      await context.addCookies([
        { name: "usayd_locale", value: "en", url: baseURL },
        { name: "usayd_theme", value: "light", url: baseURL },
        { name: "XSRF-TOKEN", value: "xsrf-admin", url: baseURL },
      ]);
    }

    // Mock 0.23.0 admin resource endpoints
    let verifiedAt: string | null = null;
    await page.route("**/api/v1/admin/teachers**", async (r) => {
      const req = r.request();
      if (req.method() === "POST" && req.url().endsWith("/verify")) {
        verifiedAt = "2027-01-02T03:00:00Z";
        return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { id: 1, is_verified: true, verified_at: verifiedAt, user_status: "active" }, message: "Verified" }) });
      }
      if (req.method() === "POST" && req.url().endsWith("/revoke-verification")) {
        verifiedAt = null;
        return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { id: 1, is_verified: false, verified_at: null, user_status: "active" }, message: "Revoked" }) });
      }
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, display_name_en: "Sheikh Ahmed", display_name_ar: "الشيخ أحمد", bio_en: "Quran Teacher", bio_ar: "معلم قرآن", languages: ["Arabic", "English"], is_published: true, is_verified: verifiedAt !== null, verified_at: verifiedAt, user_status: "active" }] }) });
    });
    await page.route("**/api/v1/admin/programs*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, title_en: "Quran Memorization", title_ar: "تحفيظ القرآن", level: "beginner", is_published: true }] }) }));
    await page.route("**/api/v1/admin/pricing-plans*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, code: "quran-4", name_en: "Monthly Plan", name_ar: "الباقة الشهرية", unit_amount_minor: 40000, is_active: true }] }) }));
    await page.route("**/api/v1/admin/bookings*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, learner_id: 2, teacher_id: 1, status: "confirmed", starts_at: "2026-12-28T10:00:00Z" }] }) }));
    await page.route("**/api/v1/admin/subscriptions*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, plan_code: "quran-4", status: "active", credits_remaining: 4 }] }) }));
    await page.route("**/api/v1/admin/payments*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: 1, amount_minor: 40000, status: "succeeded", refund_status: "requested" }] }) }));

    await page.goto("/admin/teachers");
    await expect(page.locator("body")).toContainText("Teachers Management");
    await expect(page.getByRole("button", { name: "Verify" })).toBeVisible();
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.getByRole("dialog")).toContainText("Verify Teacher Profile");
    await page.getByLabel("Audit reason (required)").fill("Credentials checked by admin");
    await page.getByRole("button", { name: "Confirm Verification" }).click();
    await expect(page.getByRole("button", { name: "Revoke" })).toBeVisible();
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
