import { test, expect } from "@playwright/test";
import axe from "axe-core";

const ok = (body: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

test.describe("Learner OpenAPI 0.22.0 Parity (USYD-531)", () => {
  test("notifications page lists real items, marks read, and passes axe", async ({ page, context, baseURL }) => {
    if (!baseURL) throw new Error("Missing baseURL");
    await context.addCookies([{ name: "usayd_locale", value: "en", url: baseURL }, { name: "XSRF-TOKEN", value: "xsrf-fx", url: baseURL }]);

    let read = false;
    await page.route("**/api/v1/me/notifications", (r) =>
      r.fulfill(ok({ data: [{ id: "10", type: "lesson_reminder", title_ar: "حصة قادمة", title_en: "Upcoming lesson", body_ar: "تبدأ خلال ساعة", body_en: "Starts in 1 hour", read_at: read ? "2027-01-01T12:00:00Z" : null, created_at: "2027-01-01T10:00:00Z" }] })),
    );
    await page.route("**/api/v1/me/notifications/10/read", (r) => {
      read = true;
      return r.fulfill(ok({ data: { id: "10", type: "lesson_reminder", title_ar: "حصة قادمة", title_en: "Upcoming lesson", body_ar: "تبدأ خلال ساعة", body_en: "Starts in 1 hour", read_at: "2027-01-01T12:00:00Z", created_at: "2027-01-01T10:00:00Z" } }));
    });

    await page.goto("/learner/notifications");
    await expect(page.getByText("Upcoming lesson")).toBeVisible();
    await page.addScriptTag({ content: axe.source });
    const res = await page.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run());
    expect(res.violations).toEqual([]);
    await page.getByRole("button", { name: "Mark as read" }).click();
    await expect(page.getByText("Notifications updated.")).toBeVisible();
    await expect(page.locator(".u-chip.info")).toContainText("Read");
  });

  test("learning plan page loads via GET /api/v1/learning-plans", async ({ page, context, baseURL }) => {
    if (!baseURL) throw new Error("Missing baseURL");
    await context.addCookies([{ name: "usayd_locale", value: "en", url: baseURL }, { name: "XSRF-TOKEN", value: "xsrf-fx", url: baseURL }]);
    await page.route("**/api/v1/learning-plans", (r) =>
      r.fulfill(ok({ data: [{ id: 7, title: "Juz Amma Plan", status: "active", curriculum_level: "beginner", goals: "Finish Surah An-Naba", notes: "Daily review", revision: 2 }] })),
    );
    await page.goto("/learner/learning-plan");
    await expect(page.getByText("Juz Amma Plan")).toBeVisible();
  });

  test("lesson detail page loads directly via GET /api/v1/lessons/{lessonId}", async ({ page, context, baseURL }) => {
    if (!baseURL) throw new Error("Missing baseURL");
    await context.addCookies([{ name: "usayd_locale", value: "en", url: baseURL }]);
    await page.route("**/api/v1/lessons/101", (r) =>
      r.fulfill(ok({ data: { id: 101, booking_id: 101, teacher_id: 2, learner_id: 3, status: "confirmed", starts_at: "2027-01-05T15:00:00Z", ends_at: "2027-01-05T16:00:00Z", meeting_url: null, can_join: false, window_status: "not_open", recording_enabled: false, provider_status: "ready", attendance_state: "pending", attendance: null, report: null } })),
    );
    await page.route("**/api/v1/lessons/101/report", (r) => r.fulfill({ status: 404, contentType: "application/problem+json", body: JSON.stringify({ status: 404, code: "NOT_FOUND" }) }));
    await page.route("**/api/v1/lessons/101/attendance", (r) => r.fulfill({ status: 404, contentType: "application/problem+json", body: JSON.stringify({ status: 404, code: "NOT_FOUND" }) }));
    await page.route("**/api/v1/booking/available-slots*", (r) => r.fulfill(ok({ data: [] })));
    await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale: "en", timezone_id: "UTC" } })));

    await page.goto("/learner/lessons/101");
    await expect(page.getByRole("heading", { name: "Lesson details & report" })).toBeVisible();
  });
});
