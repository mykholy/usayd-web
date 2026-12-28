import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import axe from "axe-core";

const bk = { id: "bk-1", learner_id: "l-1", teacher_id: "teacher-1", slot_id: "slot-1", program_id: "prog-1", subscription_id: null, starts_at: "2026-12-28T10:00:00Z", ends_at: "2026-12-28T10:30:00Z", status: "confirmed", meeting_url: null };
const flag = { key: "checkout_enabled", enabled: false, description: "Paid checkout owner gate", updated_at: "2026-12-27T00:00:00Z" };
const metrics = { pending_jobs: 2, failed_jobs: 0, queue_driver: "redis" };
const ok = (b: unknown, s = 200) => ({ status: s, contentType: "application/json", body: JSON.stringify(b) });
const prob = (s: number) => ({ status: s, contentType: "application/problem+json", body: JSON.stringify({ type: "about:blank", title: "Err", status: s, detail: "d", instance: "/api" }) });
const audit = async (p: Page) => {
  await p.addScriptTag({ content: axe.source });
  const r = await p.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }));
  expect(r.violations.map((v) => v.id)).toEqual([]);
};
const seed = (c: BrowserContext, url: string, l: "ar" | "en", t: "light" | "dark") =>
  c.addCookies([{ name: "usayd_locale", value: l, url }, { name: "usayd_theme", value: t, url }, { name: "XSRF-TOKEN", value: "xsrf-fx", url }]);

for (const locale of ["ar", "en"] as const) {
  test(`teacher & admin portals (${locale})`, async ({ page, context, baseURL }) => {
    const ar = locale === "ar", theme = ar ? "light" : "dark";
    await seed(context, baseURL!, locale, theme);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    const reportCalls: { status: string; key: string | null }[] = [];
    let flagPayload: { enabled: boolean; reason: string } | null = null;

    await page.route("**/api/v1/bookings", (r) => r.fulfill(ok({ data: [bk] })));
    await page.route("**/api/v1/teacher/availability*", (r) => r.fulfill(ok({ data: [] })));
    await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale, country_code: "EG", timezone_id: "Africa/Cairo" } })));
    await page.route("**/api/v1/lessons/bk-1/report", async (r) => {
      if (r.request().method() === "POST") {
        const body = r.request().postDataJSON() as { status: string; summary: string; homework: string; attendance_status: string; strengths: string; next_steps: string };
        reportCalls.push({ status: body.status, key: await r.request().headerValue("idempotency-key") });
        return r.fulfill(ok({ data: { id: "rep-1", booking_id: "bk-1", ...body, published_at: body.status === "published" ? "2026-12-28T11:00:00Z" : null } }, 201));
      }
      return r.fulfill(prob(404));
    });
    await page.route("**/api/v1/admin/feature-flags", (r) => r.fulfill(ok({ data: [flag] })));
    await page.route("**/api/v1/admin/feature-flags/checkout_enabled", async (r) => {
      flagPayload = r.request().postDataJSON() as { enabled: boolean; reason: string };
      return r.fulfill(ok({ data: { ...flag, enabled: flagPayload.enabled } }));
    });
    await page.route("**/api/v1/queue/metrics", (r) => r.fulfill(ok(metrics)));

    await page.goto("/teacher");
    await expect(page.locator("html")).toHaveAttribute("dir", ar ? "rtl" : "ltr");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("link", { name: ar ? "تحرير التقرير" : "Edit report" })).toBeVisible();
    await expect(page.locator('input[type="datetime-local"]')).toBeVisible();
    await expect(page.getByText("Africa/Cairo").first()).toBeVisible();
    await audit(page);

    await page.goto("/teacher/lessons/bk-1/report");
    await page.getByLabel(ar ? "حالة الحضور" : "Attendance outcome").selectOption("present");
    await page.getByLabel(ar ? "ملاحظة للمتعلم" : "Note to learner").fill("Solid recitation");
    await page.getByLabel(ar ? "واجب الحصة القادمة" : "Tasks until next lesson").fill("Review ayah 1-5");
    await page.getByRole("button", { name: ar ? "حفظ المسودة" : "Save draft" }).click();
    await expect(page.getByRole("status").filter({ hasText: ar ? "تم حفظ المسودة" : "Draft saved" })).toBeVisible();
    await page.getByRole("button", { name: ar ? "نشر التقرير" : "Publish report" }).click();
    await expect(page.getByText(ar ? "تأكيد نشر التقرير" : "Confirm report publication")).toBeVisible();
    await page.getByRole("button", { name: ar ? "تأكيد النشر الآن" : "Confirm publish" }).click();
    await expect(page.getByRole("status").filter({ hasText: ar ? "تم نشر التقرير" : "Report published" })).toBeVisible();
    expect(reportCalls.map((x) => x.status)).toEqual(["draft", "published"]);
    expect(reportCalls.every((x) => /^usayd-/.test(x.key ?? ""))).toBe(true);
    await audit(page);

    await page.goto("/admin");
    await expect(page.getByText("checkout_enabled").first()).toBeVisible();
    await expect(page.getByText("pending_jobs")).toBeVisible();
    // Mandatory reason blocks submission before confirmation.
    await page.getByRole("button", { name: ar ? "طلب التفعيل" : "Request enable" }).click();
    await expect(page.getByRole("alert").filter({ hasText: ar ? "أدخل سبب التعديل" : "Enter a reason" })).toBeVisible();
    expect(flagPayload).toBeNull();
    await page.getByLabel(/checkout_enabled/).fill("Owner staging check");
    await page.getByRole("button", { name: ar ? "طلب التفعيل" : "Request enable" }).click();
    await expect(page.getByText(ar ? "تأكيد تعديل علم الميزة" : "Confirm feature flag change")).toBeVisible();
    await page.getByRole("button", { name: ar ? "تأكيد وتنفيذ التعديل" : "Confirm and apply" }).click();
    await expect(page.getByRole("status").filter({ hasText: ar ? "تم تحديث علم الميزة" : "updated successfully" })).toBeVisible();
    expect(flagPayload).toEqual({ enabled: true, reason: "Owner staging check" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await audit(page);
  });
}

test("teacher availability error surfaces alert instead of empty state", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  await page.route("**/api/v1/bookings", (r) => r.fulfill(ok({ data: [bk] })));
  await page.route("**/api/v1/teacher/availability*", (r) => r.fulfill(prob(500)));
  await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale: "en", country_code: "EG", timezone_id: "Africa/Cairo" } })));
  await page.goto("/teacher");
  await expect(page.getByRole("alert").filter({ hasText: "Could not load availability slots." })).toBeVisible();
  await expect(page.getByText("No availability slots added yet.")).toHaveCount(0);
});

test("teacher schedule hides classroom link on cancelled bookings and shows on confirmed", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  const bkConfirmed = { ...bk, id: "bk-conf", status: "confirmed" };
  const bkCancelled = { ...bk, id: "bk-canc", status: "cancelled" };
  await page.route("**/api/v1/bookings", (r) => r.fulfill(ok({ data: [bkConfirmed, bkCancelled] })));
  await page.route("**/api/v1/teacher/availability*", (r) => r.fulfill(ok({ data: [] })));
  await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale: "en", country_code: "EG", timezone_id: "Africa/Cairo" } })));
  await page.goto("/teacher");
  await expect(page.getByRole("link", { name: "Classroom" })).toHaveCount(1);
  await expect(page.locator('a[href="/classroom/bk-conf"]')).toBeVisible();
  await expect(page.locator('a[href="/classroom/bk-canc"]')).toHaveCount(0);
});

test("admin operations tabs supports audit events explorer", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  await page.route("**/api/v1/admin/feature-flags", (r) => r.fulfill(ok({ data: [flag] })));
  await page.route("**/api/v1/admin/audit-events", (r) => r.fulfill(ok({ data: [{ id: "aud-1", action: "feature_flag.updated", subject_type: "FeatureFlag", subject_id: "checkout_enabled" }] })));
  await page.route("**/api/v1/queue/metrics", (r) => r.fulfill(ok(metrics)));
  await page.goto("/admin");
  await expect(page.getByRole("tab", { name: "Audit logs" })).toBeVisible();
  await page.getByRole("tab", { name: "Audit logs" }).click();
  await expect(page.getByText("feature_flag.updated")).toBeVisible();
  await audit(page);
});

test("admin console fails closed on 403 access denied", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  await page.route("**/api/v1/admin/feature-flags", (r) => r.fulfill(prob(403)));
  await page.route("**/api/v1/queue/metrics", (r) => r.fulfill(prob(403)));
  await page.goto("/admin");
  await expect(page.getByText("Administrator access required")).toBeVisible();
  await expect(page.getByText("pending_jobs")).toHaveCount(0);
  await audit(page);
});

