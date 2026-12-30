import { test, expect, type BrowserContext } from "@playwright/test";

const ok = (b: unknown, s = 200) => ({ status: s, contentType: "application/json", body: JSON.stringify(b) });

const seed = (c: BrowserContext, url: string, l: "ar" | "en", t: "light" | "dark") =>
  c.addCookies([{ name: "usayd_locale", value: l, url }, { name: "usayd_theme", value: t, url }, { name: "XSRF-TOKEN", value: "xsrf-fx", url }]);

test("teacher original html polish, lesson briefing and learning plans", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  await page.route("**/*", async (r, req) => {
    const url = req.url();
    console.log("REQ:", req.method(), url);
    if (url.includes("/api/v1/bookings")) return r.fulfill(ok({ data: [] }));
    if (url.includes("/api/v1/teacher/availability")) return r.fulfill(ok({ data: [] }));
    if (url.includes("/api/v1/me/preferences")) return r.fulfill(ok({ data: { locale: "en", country_code: "EG", timezone_id: "Africa/Cairo" } }));
    if (url.includes("/api/v1/learning-plans")) return r.fulfill(ok({ data: [{ id: 101, learner_id: 123, status: "active", purpose: "Master Tajweed rules" }] }));
    if (url.includes("/api/v1/lessons/1/report")) return r.fulfill(ok({ data: { id: 1, booking_id: 10, status: "draft", summary: "", homework: "", attendance_status: "present", revision: 0 } }));
    if (url.includes("/api/v1/lessons/1")) return r.fulfill(ok({ data: { id: 1, booking_id: 10, program_id: 1, teacher_id: 5, learner_id: 123, starts_at: "2026-12-30T10:00:00Z", ends_at: "2026-12-30T11:00:00Z", status: "confirmed", can_join: true, window_status: "open", recording_enabled: false, provider_status: "ready", attendance_state: "pending" } }));
    return r.continue();
  });

  await page.goto("/teacher");
  await expect(page.getByText("Assigned learning plans")).toBeVisible();
  await expect(page.getByText("Master Tajweed rules")).toBeVisible();

  await page.goto("/teacher/lessons/1/report");
  await expect(page.getByText("Lesson briefing & details")).toBeVisible();
  await expect(page.getByText("Learner: #123")).toBeVisible();
});
