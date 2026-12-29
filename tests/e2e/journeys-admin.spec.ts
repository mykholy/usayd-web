import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import axe from "axe-core";

const flag = { key: "checkout_enabled", enabled: false, description: "Paid checkout owner gate", updated_at: "2026-12-27T00:00:00Z" };
const metrics = { pending_jobs: 2, failed_jobs: 0, queue_driver: "redis" };
const auditEvents = [
  { id: 99, action: "admin.program.updated", subject_type: "program", subject_id: "10", purpose: "Launch pilot", created_at: "2026-12-28T09:00:00Z" },
];

const ok = (b: unknown, s = 200) => ({ status: s, contentType: "application/json", body: JSON.stringify(b) });
const prob = (s: number) => ({ status: s, contentType: "application/problem+json", body: JSON.stringify({ type: "about:blank", title: "Err", status: s, detail: "d", instance: "/api" }) });

const audit = async (p: Page) => {
  await p.addScriptTag({ content: axe.source });
  const r = await p.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }));
  expect(r.violations.map((v) => v.id)).toEqual([]);
};

const seedSession = (c: BrowserContext, url: string, l: "ar" | "en", t: "light" | "dark") =>
  c.addCookies([
    { name: "usayd_locale", value: l, url },
    { name: "usayd_theme", value: t, url },
    { name: "XSRF-TOKEN", value: "usayd-xsrf-token", url },
  ]);

for (const locale of ["ar", "en"] as const) {
  for (const width of [390, 1440] as const) {
    test(`admin operations and fail-closed security journey (${locale}, ${width}px viewport)`, async ({ page, context, baseURL }) => {
      if (!baseURL) throw new Error("Missing test baseURL");
      const ar = locale === "ar", theme = ar ? "light" : "dark";
      await seedSession(context, baseURL, locale, theme);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });

      let flagPayload: { enabled: boolean; reason: string } | null = null;
      let auditHeader: string | null = null;

      await page.route("**/api/v1/admin/feature-flags", (r) => r.fulfill(ok({ data: [flag] })));
      await page.route("**/api/v1/admin/feature-flags/checkout_enabled", async (r) => {
        flagPayload = r.request().postDataJSON() as { enabled: boolean; reason: string };
        return r.fulfill(ok({ data: { ...flag, enabled: flagPayload.enabled } }));
      });
      await page.route("**/api/v1/queue/metrics", (r) => r.fulfill(ok(metrics)));
      await page.route("**/api/v1/admin/users*", (r) => r.fulfill(ok({ data: [{ id: 1, name: "Sara Admin", email: "admin@example.invalid", role: "admin", status: "active" }], meta: { total: 1 } })));
      await page.route("**/api/v1/admin/audit-events*", (r) => r.fulfill(ok({ data: auditEvents, meta: { total: 1 } })));
      await page.route("**/api/v1/admin/programs**", async (r) => {
        if (r.request().method() === "PUT") {
          auditHeader = await r.request().headerValue("x-audit-reason");
          return r.fulfill(ok({ data: { id: 10, title_en: "Hifz", is_published: true } }));
        }
        return r.fulfill(ok({ data: [{ id: 10, title_en: "Hifz", is_published: false }], meta: { total: 1 } }));
      });

      // Step 1: Admin Operational Tabs & Feature Flags (Change-Reason enforcement)
      await page.goto("/admin");
      await expect(page.locator("html")).toHaveAttribute("dir", ar ? "rtl" : "ltr");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await expect(page.getByText("checkout_enabled").first()).toBeVisible();

      // Feature flag change requires mandatory reason
      await page.getByRole("button", { name: ar ? "طلب التفعيل" : "Request enable" }).click();
      await expect(page.getByRole("alert").filter({ hasText: ar ? "أدخل سبب التعديل" : "Enter a reason" })).toBeVisible();
      expect(flagPayload).toBeNull();

      await page.getByLabel(/checkout_enabled/).fill("Owner staging approval");
      await page.getByRole("button", { name: ar ? "طلب التفعيل" : "Request enable" }).click();
      await expect(page.getByText(ar ? "تأكيد تعديل علم الميزة" : "Confirm feature flag change")).toBeVisible();
      await page.getByRole("button", { name: ar ? "تأكيد وتنفيذ التعديل" : "Confirm and apply" }).click();
      await expect(page.getByRole("status").filter({ hasText: ar ? "تم تحديث علم الميزة" : "updated successfully" })).toBeVisible();
      expect(flagPayload).toEqual({ enabled: true, reason: "Owner staging approval" });
      await audit(page);

      // Step 2: Programs management & Audit logs filter/pagination
      await page.getByRole("tab", { name: ar ? "البرامج" : "Programs" }).click();
      await expect(page.getByText("Hifz")).toBeVisible();
      await page.getByRole("button", { name: ar ? "نشر / تفعيل" : "Publish / Activate" }).click();
      await expect(page.getByText(ar ? "أدخل سبب التعديل قبل الإرسال." : "Enter an audit reason before saving.")).toBeVisible();
      await page.getByLabel(ar ? "سبب التعديل الإداري (إلزامي)" : "Audit reason (required)").fill("Pilot release");
      await page.getByRole("button", { name: ar ? "نشر / تفعيل" : "Publish / Activate" }).click();
      expect(auditHeader).toBe("Pilot release");

      await page.getByRole("tab", { name: ar ? "سجل التدقيق" : "Audit logs" }).click();
      await expect(page.getByText("admin.program.updated")).toBeVisible();
      await audit(page);

      // Step 3: Denied 403 learner/teacher fail-closed guard
      await page.route("**/api/v1/admin/**", (r) => r.fulfill(prob(403)));
      await page.goto("/admin");
      await expect(page.locator(".u-alert").filter({ hasText: /administrator|restricted|403|unauthorized|forbidden|وصول|مدير/i })).toBeVisible();

      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await audit(page);
    });
  }
}
