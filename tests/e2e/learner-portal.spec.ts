import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import axe from "axe-core";

const slot = { id: "slot-1", teacher_id: "teacher-1", program_id: "prog-1", starts_at: "2026-12-28T10:00:00Z", ends_at: "2026-12-28T10:30:00Z", status: "available" };
const bk = { id: "bk-1", learner_id: "l-1", teacher_id: "teacher-1", slot_id: "slot-1", program_id: "prog-1", subscription_id: "sub-1", starts_at: slot.starts_at, ends_at: slot.ends_at, status: "confirmed", meeting_url: null };
const sub = { id: "sub-1", plan_code: "quran-4", status: "active", credits_remaining: 4, currency_code: "EGP", current_period_start: "2026-12-01T00:00:00Z", current_period_end: "2027-01-01T00:00:00Z" };
const plan = { code: "quran-4", market_code: "EG", program_slug: "quran-memorization", name: "Quran 4 Lessons", currency_code: "EGP", unit_amount_minor: 50000, fraction_digits: 2, lessons_per_month: 4, billing_period: "monthly" };
const market = { code: "EG", name: "Egypt", name_ar: "مصر", name_en: "Egypt", currency_code: "EGP", default_timezone: "Africa/Cairo", waitlist_only: false };
const quote = { plan_code: "quran-4", market_code: "EG", currency_code: "EGP", fraction_digits: 2, subtotal_minor: 50000, discount_minor: 5000, tax_minor: 0, total_minor: 45000, checkout_enabled: false, expires_at: "2099-01-01T00:00:00Z" };
const prob = (s: number) => ({ status: s, contentType: "application/problem+json", body: JSON.stringify({ type: "about:blank", title: "E", status: s, detail: "d", instance: "/api" }) });
const ok = (b: unknown, s = 200) => ({ status: s, contentType: "application/json", body: JSON.stringify(b) });
const audit = async (p: Page) => {
  await p.addScriptTag({ content: axe.source });
  const r = await p.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }));
  expect(r.violations.map((v) => v.id)).toEqual([]);
};
const seed = (c: BrowserContext, url: string, l: "ar" | "en", t: "light" | "dark") =>
  c.addCookies([{ name: "usayd_locale", value: l, url }, { name: "usayd_theme", value: t, url }, { name: "XSRF-TOKEN", value: "xsrf-fx", url }]);

for (const locale of ["ar", "en"] as const) {
  test(`learner portal (${locale})`, async ({ page, context, baseURL }) => {
    const ar = locale === "ar", theme = ar ? "light" : "dark";
    await seed(context, baseURL!, locale, theme);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    let bKey: string | null = null, qKey: string | null = null;
    await page.route("**/api/v1/bookings", async (r) => r.request().method() === "POST" ? (bKey = await r.request().headerValue("idempotency-key"), r.fulfill(ok({ data: bk }, 201))) : r.fulfill(ok({ data: [bk] })));
    await page.route("**/api/v1/subscriptions", (r) => r.fulfill(ok({ data: [sub] })));
    await page.route("**/api/v1/public/pricing*", (r) => r.fulfill(ok({ data: [plan], meta: {} })));
    await page.route("**/api/v1/public/markets", (r) => r.fulfill(ok({ data: [market], meta: { locale, count: 1 } })));
    await page.route("**/api/v1/me/notifications", (r) => r.fulfill(ok({ data: [], meta: { total: 0, unread_count: 0 } })));
    await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale, country_code: "EG", timezone_id: "Africa/Cairo" } })));
    await page.route("**/api/v1/booking/available-slots*", (r) => r.fulfill(ok({ data: [slot] })));
    await page.route("**/api/v1/lessons/bk-1", (r) => r.fulfill(ok({ data: { id: bk.id, booking_id: bk.id, teacher_id: bk.teacher_id, learner_id: bk.learner_id, status: bk.status, starts_at: bk.starts_at, ends_at: bk.ends_at, meeting_url: bk.meeting_url, can_join: true, window_status: "open", recording_enabled: false, provider_status: "ready", attendance_state: "pending", attendance: null, report: null } })));
    await page.route("**/api/v1/lessons/bk-1/report", (r) => r.fulfill(prob(404)));
    await page.route("**/api/v1/lessons/bk-1/join", (r) => r.fulfill(ok({ data: { booking_id: "bk-1", can_join: true, window_status: "open", starts_at: bk.starts_at, ends_at: bk.ends_at, meeting_url: "https://meet.example.invalid/room" } })));
    await page.route("**/api/v1/me/checkout-quotes", async (r) => (qKey = await r.request().headerValue("idempotency-key"), r.fulfill(ok({ data: quote }, 201))));
    await page.goto("/learner");
    await expect(page.locator("html")).toHaveAttribute("dir", ar ? "rtl" : "ltr");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByText("Quran 4 Lessons")).toBeVisible(); await expect(page.getByText("Africa/Cairo")).toBeVisible(); await audit(page);
    await page.goto("/learner/bookings"); await page.getByRole("radio").first().check();
    await page.getByRole("button", { name: ar ? "تأكيد حجز الموعد" : "Confirm booking" }).click();
    await expect(page.getByRole("status").filter({ hasText: ar ? "تم تأكيد الحجز" : "confirmed" })).toBeVisible();
    expect(bKey).toMatch(/^usayd-/); await audit(page);
    await page.goto("/learner/lessons/bk-1");
    await expect(page.getByText(ar ? "التقرير قيد المراجعة الأكاديمية" : "Report awaiting teacher approval")).toBeVisible();
    await page.getByRole("button", { name: ar ? "التحقق من نافذة الدخول" : "Check join window" }).click();
    await expect(page.getByRole("link", { name: ar ? "فتح رابط الحصة الآمن" : "Open secure meeting link" })).toBeVisible(); await audit(page);
    await page.goto("/learner/subscription");
    await page.getByRole("button", { name: ar ? "طلب عرض سعر من الخادم" : "Request server quote" }).click();
    await expect(page.getByText("EGP 450.00")).toBeVisible(); expect(qKey).toMatch(/^usayd-/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true); await audit(page);
  });
}

test("learner portal empty, 401, 409 and notification error states", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  await page.route("**/api/v1/bookings", (r) => r.fulfill(prob(401)));
  await page.route("**/api/v1/subscriptions", (r) => r.fulfill(prob(401)));
  await page.goto("/learner"); await expect(page.getByText("Sign in to access this page.")).toBeVisible();
  await page.unroute("**/api/v1/bookings");
  await page.unroute("**/api/v1/subscriptions");
  await page.route("**/api/v1/bookings", (r) => r.fulfill(r.request().method() === "POST" ? prob(409) : ok({ data: [] })));
  await page.route("**/api/v1/subscriptions", (r) => r.fulfill(ok({ data: [] })));
  await page.route("**/api/v1/public/pricing*", (r) => r.fulfill(ok({ data: [plan], meta: {} })));
  await page.route("**/api/v1/me/notifications", (r) => r.fulfill(prob(500)));
  await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale: "en", country_code: "EG", timezone_id: "Africa/Cairo" } })));
  await page.goto("/learner");
  await expect(page.getByRole("alert").filter({ hasText: "Could not load notifications." })).toBeVisible();
  await expect(page.getByText("No notifications right now.")).toHaveCount(0);
  await page.route("**/api/v1/booking/available-slots*", (r) => r.fulfill(ok({ data: [slot] })));
  await page.goto("/learner/bookings"); await expect(page.getByText("No bookings recorded yet.")).toBeVisible();
  await page.getByRole("radio").first().check(); await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "no longer available" }).first()).toBeVisible();
});
