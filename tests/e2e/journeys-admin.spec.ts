import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import axe from "axe-core";

const flag = { key: "checkout_enabled", enabled: false, description: "Paid checkout owner gate", updated_at: "2026-12-27T00:00:00Z" };
const metrics = { pending_jobs: 2, failed_jobs: 0, queue_driver: "redis" };
const auditEvents = [
  { id: 99, action: "admin.user.updated", subject_type: "user", subject_id: "1", purpose: "Role update", created_at: "2026-12-28T09:00:00Z" },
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

      await page.route("**/api/v1/admin/summary", (r) => r.fulfill(ok({ total_learners: 120, active_learners: 95, total_teachers: 15, total_programs: 8, active_subscriptions: 80, total_bookings: 450 })));
      await page.route("**/api/v1/admin/feature-flags", (r) => r.fulfill(ok({ data: [flag] })));
      await page.route("**/api/v1/admin/feature-flags/checkout_enabled", async (r) => {
        flagPayload = r.request().postDataJSON() as { enabled: boolean; reason: string };
        return r.fulfill(ok({ data: { ...flag, enabled: flagPayload.enabled } }));
      });
      await page.route("**/api/v1/queue/metrics", (r) => r.fulfill(ok(metrics)));
      await page.route("**/api/v1/admin/users*", (r) => r.fulfill(ok({ data: [{ id: 1, name: "Sara Admin", email: "admin@example.invalid", role: "admin", status: "active" }], meta: { total: 1 } })));
      await page.route("**/api/v1/admin/audit-events*", (r) => r.fulfill(ok({ data: auditEvents, meta: { total: 1 } })));

      // Step 1: Executive Dashboard on /admin
      await page.goto("/admin");
      await expect(page.locator("html")).toHaveAttribute("dir", ar ? "rtl" : "ltr");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await expect(page.getByText(ar ? "لوحة القيادة التنفيذية للإدارة" : "Executive Operations Dashboard")).toBeVisible();
      await audit(page);

      // Step 2: Feature Flags & Queue Metrics on /admin/settings (Change-Reason enforcement)
      await page.goto("/admin/settings");
      await expect(page.getByText("checkout_enabled").first()).toBeVisible();

      await page.getByRole("button", { name: ar ? "طلب التفعيل" : "Request enable" }).click();
      const errEl = page.getByText(ar ? "أدخل سبب التعديل قبل الحفظ." : "Enter a reason before updating a flag.");
      await errEl.scrollIntoViewIfNeeded();
      await expect(errEl).toBeVisible();
      expect(flagPayload).toBeNull();

      await page.getByLabel(/checkout_enabled/).fill("Owner staging approval");
      await page.getByRole("button", { name: ar ? "طلب التفعيل" : "Request enable" }).click();
      await expect(page.getByText(ar ? "تأكيد تعديل علم الميزة" : "Confirm feature flag change")).toBeVisible();
      await page.getByRole("button", { name: ar ? "تأكيد وتنفيذ التعديل" : "Confirm and apply" }).click();
      await expect(page.getByText(ar ? "تم تحديث علم الميزة بنجاح." : "Feature flag updated successfully.")).toBeVisible();
      expect(flagPayload).toEqual({ enabled: true, reason: "Owner staging approval" });
      await audit(page);

      // Step 3: Users Manager on /admin/users & Audit Logs on /admin/audit
      await page.goto("/admin/users");
      await expect(page.getByText("admin@example.invalid")).toBeVisible();

      await page.goto("/admin/audit");
      await expect(page.getByText("admin.user.updated")).toBeVisible();
      await audit(page);

      // Step 4: Denied 403 fail-closed security guard
      await page.route("**/api/v1/admin/**", (r) => r.fulfill(prob(403)));
      await page.goto("/admin/settings");
      await expect(page.locator(".u-alert").filter({ hasText: /administrator|restricted|403|unauthorized|forbidden|وصول|مدير/i })).toBeVisible();

      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await audit(page);
    });
  }
}
