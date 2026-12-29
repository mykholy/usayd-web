import { test, expect, type BrowserContext } from "@playwright/test";

const ok = (b: unknown, s = 200) => ({ status: s, contentType: "application/json", body: JSON.stringify(b) });

const seed = (c: BrowserContext, url: string, l: "ar" | "en", t: "light" | "dark") =>
  c.addCookies([{ name: "usayd_locale", value: l, url }, { name: "usayd_theme", value: t, url }, { name: "XSRF-TOKEN", value: "xsrf-fx", url }]);

test("teacher bulk availability and learner progress parity", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  await page.route("**/api/v1/bookings", (r) => r.fulfill(ok({ data: [] })));
  await page.route("**/api/v1/teacher/availability*", (r) => r.fulfill(ok({ data: [] })));
  await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale: "en", country_code: "EG", timezone_id: "Africa/Cairo" } })));
  await page.route("**/api/v1/teachers/me/availability", (r) => r.fulfill(ok({ data: [{ id: "slot-bulk-1", starts_at: "2026-12-30T10:00:00Z", ends_at: "2026-12-30T11:00:00Z", status: "open" }] }, 200)));
  await page.route("**/api/v1/learners/123/progress", (r) => r.fulfill(ok({ data: { learner_id: 123, totals: { lessons_recorded: 5, attendance_present: 4, attendance_late: 1, attendance_absent: 0, attendance_excused: 0, attendance_rate: 100, published_reports_count: 5 }, evaluation_averages: { memorization: 4.5, tajweed: 4.0, fluency: 4.2, participation: 5.0 }, recent_reports: [] } })));
  await page.route("**/api/v1/learning-plans/456/override", (r) => r.fulfill(ok({ data: { id: 456, learner_id: 123, status: "active" }, audit_event_id: 999 })));
  await page.route("**/api/v1/me/notifications", (r) => r.fulfill(ok({ data: [{ id: "n-1", type: "system", title_ar: "إشعار", title_en: "Notice", body_ar: "محتوى", body_en: "Body", read_at: null, created_at: "2026-12-29T00:00:00Z" }] })));
  await page.route("**/api/v1/me/notifications/n-1/read", (r) => r.fulfill(ok({ data: { id: "n-1", read_at: "2026-12-29T00:00:00Z" } })));

  await page.goto("/teacher");
  await expect(page.getByText("Bulk availability editor")).toBeVisible();
  await page.getByLabel("Slot Date").fill("2026-12-30");
  await page.getByLabel("Slot Time").fill("10:00");
  await page.getByRole("button", { name: "Save bulk availability" }).click();
  await expect(page.getByText("Bulk availability saved successfully.")).toBeVisible();

  // Test Learner Progress
  await page.getByLabel("Learner ID").fill("123");
  await page.getByRole("button", { name: "Load progress" }).click();
  await expect(page.getByText("Lessons Recorded: 5")).toBeVisible();

  // Test Override
  await page.getByLabel("Learning Plan ID").fill("456");
  await page.getByLabel("Audit Reason / Notes (Mandatory)").fill("Adjusting curriculum pace for student needs");
  await page.getByRole("button", { name: "Submit Override" }).click();
  await expect(page.getByText("Override executed successfully.")).toBeVisible();

  // Test Notifications
  await page.getByRole("button", { name: "Load notifications" }).click();
  await expect(page.getByText("Notice")).toBeVisible();
  await page.getByRole("button", { name: "Mark read" }).click();
});
