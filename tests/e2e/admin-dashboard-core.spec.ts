import { test, expect } from "@playwright/test";
import axe from "axe-core";

const ok = (b: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(b) });

test("admin dashboard core navigation, executive summary, users, audit, and settings pass axe", async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: "usayd_locale", value: "en", url: baseURL! },
    { name: "usayd_theme", value: "dark", url: baseURL! },
    { name: "XSRF-TOKEN", value: "xsrf-admin", url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });

  await page.route("**/api/v1/admin/summary", (r) => r.fulfill(ok({ total_learners: 120, active_learners: 95, total_teachers: 15, total_programs: 8, active_subscriptions: 80, total_bookings: 450 })));
  await page.route("**/api/v1/admin/feature-flags", (r) => r.fulfill(ok({ data: [{ key: "maintenance_mode", enabled: false, description: "Maintenance mode flag", updated_at: "2026-01-01T00:00:00Z" }] })));
  await page.route("**/api/v1/queue/metrics", (r) => r.fulfill(ok({ pending_jobs: 2 })));
  await page.route("**/api/v1/admin/users*", (r) => r.fulfill(ok({ data: [{ id: 1, name: "Ahmed Learner", email: "ahmed@example.invalid", role: "learner", status: "active" }], meta: { total: 1 } })));
  await page.route("**/api/v1/admin/audit-events*", (r) => r.fulfill(ok({ data: [{ id: 42, action: "admin.user.updated", subject_type: "user", subject_id: "1", purpose: "Role update" }], meta: { total: 1 } })));

  // 1. Executive Dashboard
  await page.goto("/admin");
  await expect(page.getByText("Executive Operations Dashboard")).toBeVisible();
  await expect(page.getByText("120")).toBeVisible(); // total learners

  // 2. Users Manager
  await page.goto("/admin/users");
  await expect(page.getByText("ahmed@example.invalid")).toBeVisible();

  // 3. Audit Trail
  await page.goto("/admin/audit");
  await expect(page.getByText("admin.user.updated")).toBeVisible();

  // 4. Settings & Flags
  await page.goto("/admin/settings");
  await expect(page.getByText("maintenance_mode", { exact: true })).toBeVisible();

  // 5. Accessibility audit
  await page.addScriptTag({ content: axe.source });
  const r = await page.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } }));
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
