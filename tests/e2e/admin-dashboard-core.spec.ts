import { test, expect, type Page } from "@playwright/test";
import axe from "axe-core";

const ok = (b: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(b) });

async function expectNoAxeViolations(page: Page) {
  await page.addScriptTag({ content: axe.source });
  const r = await page.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } }));
  expect(r.violations.map((v) => v.id)).toEqual([]);
}

test("admin dashboard core navigation, executive summary, users, audit, and settings pass axe", async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: "usayd_locale", value: "en", url: baseURL! },
    { name: "usayd_theme", value: "dark", url: baseURL! },
    { name: "XSRF-TOKEN", value: "xsrf-admin", url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });

  await page.route("**/api/v1/admin/summary", (r) => r.fulfill(ok({
    generated_at: "2027-01-01T00:00:00Z",
    users: { total: 140, active: 95, suspended: 2, by_role: { learner: 120, teacher: 15, academic: 1, support: 1, finance: 1, admin: 2 } },
    teachers: { total: 15, published: 12 },
    programs: { total: 8, published: 6 },
    pricing_plans: { total: 12, active: 9 },
    bookings: { total: 450, confirmed: 400, cancelled: 20, completed: 30, upcoming_7d: 18 },
    subscriptions: { total: 90, active: 80, refund_pending: 1, suspended: 2, cancelled: 4, refunded: 1, expired: 2 },
    payments: { total: 100, succeeded: 92, pending: 4, failed: 2, refund_requested: 1, refunded: 1 },
    reports: { total: 35, draft: 5, published: 30 },
    feature_flags: { total: 3, enabled: 1 },
    audit_events: { total: 200, last_24h: 12 },
  })));
  await page.route("**/api/v1/admin/feature-flags", (r) => r.fulfill(ok({ data: [{ key: "maintenance_mode", enabled: false, description: "Maintenance mode flag", updated_at: "2026-01-01T00:00:00Z" }] })));
  await page.route("**/api/v1/queue/metrics", (r) => r.fulfill(ok({ pending_jobs: 2 })));
  await page.route("**/api/v1/admin/users*", (r) => r.fulfill(ok({ data: [{ id: 1, name: "Ahmed Learner", email: "ahmed@example.invalid", role: "learner", status: "active" }], meta: { total: 1 } })));
  await page.route("**/api/v1/admin/audit-events*", (r) => r.fulfill(ok({ data: [{ id: 42, action: "admin.user.updated", subject_type: "user", subject_id: "1", purpose: "Role update" }], meta: { total: 1 } })));

  // 1. Executive Dashboard
  await page.goto("/admin");
  await expect(page.getByText("Executive Operations Dashboard")).toBeVisible();
  await expect(page.getByText("120")).toBeVisible(); // users.by_role.learner
  await expect(page.getByText("95")).toBeVisible(); // users.active
  await expectNoAxeViolations(page);

  // 2. Users Manager
  await page.goto("/admin/users");
  await expect(page.getByText("ahmed@example.invalid")).toBeVisible();
  await expectNoAxeViolations(page);

  // 3. Audit Trail
  await page.goto("/admin/audit");
  await expect(page.getByText("admin.user.updated")).toBeVisible();
  await expectNoAxeViolations(page);

  // 4. Settings & Flags
  await page.goto("/admin/settings");
  await expect(page.getByText("maintenance_mode", { exact: true })).toBeVisible();
  await expectNoAxeViolations(page);
});
