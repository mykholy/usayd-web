import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import axe from "axe-core";

const slot = { id: "slot-1", teacher_id: "teacher-1", program_id: "prog-1", starts_at: "2026-12-28T10:00:00Z", ends_at: "2026-12-28T10:30:00Z", status: "available" };
const bk = { id: "bk-1", learner_id: "l-1", teacher_id: "teacher-1", slot_id: "slot-1", program_id: "prog-1", subscription_id: "sub-1", starts_at: slot.starts_at, ends_at: slot.ends_at, status: "confirmed", meeting_url: "https://meet.example.invalid/room" };
const sub = { id: "sub-1", plan_code: "quran-4", status: "active", credits_remaining: 4, currency_code: "EGP", current_period_start: "2026-12-01T00:00:00Z", current_period_end: "2027-01-01T00:00:00Z" };
const plan = { code: "quran-4", market_code: "EG", program_slug: "quran-memorization", name: "Quran 4 Lessons", currency_code: "EGP", unit_amount_minor: 50000, fraction_digits: 2, lessons_per_month: 4, billing_period: "monthly" };
const market = { code: "EG", name: "Egypt", name_ar: "مصر", name_en: "Egypt", currency_code: "EGP", default_timezone: "Africa/Cairo", waitlist_only: false };
const quote = { plan_code: "quran-4", market_code: "EG", currency_code: "EGP", fraction_digits: 2, subtotal_minor: 50000, discount_minor: 5000, tax_minor: 0, total_minor: 45000, checkout_enabled: false, expires_at: "2099-01-01T00:00:00Z" };

const ok = (b: unknown, s = 200) => ({ status: s, contentType: "application/json", body: JSON.stringify(b) });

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
    test(`student complete journey (${locale}, ${width}px viewport)`, async ({ page, context, baseURL }) => {
      if (!baseURL) throw new Error("Missing test baseURL");
      const ar = locale === "ar", theme = ar ? "light" : "dark";
      await seedSession(context, baseURL, locale, theme);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });

      let bookingIdempotencyKey: string | null = null;
      let quoteIdempotencyKey: string | null = null;

      // Mocked contract routes (Mocked API contract check phase)
      await page.route("**/api/v1/programs*", (r) => r.fulfill(ok({ data: [{ id: "prog-1", slug: "quran-memorization", title_en: "Quran Memorization", title_ar: "تحفيظ القرآن" }] })));
      await page.route("**/api/v1/bookings", async (r) => {
        if (r.request().method() === "POST") {
          bookingIdempotencyKey = await r.request().headerValue("idempotency-key");
          return r.fulfill(ok({ data: bk }, 201));
        }
        return r.fulfill(ok({ data: [bk] }));
      });
      await page.route("**/api/v1/subscriptions", (r) => r.fulfill(ok({ data: [sub] })));
      await page.route("**/api/v1/public/pricing*", (r) => r.fulfill(ok({ data: [plan], meta: {} })));
      await page.route("**/api/v1/public/markets", (r) => r.fulfill(ok({ data: [market], meta: { locale, count: 1 } })));
      await page.route("**/api/v1/me/notifications", (r) => r.fulfill(ok({ data: [{ id: "notif-1", title: ar ? "تذكير بالحصة" : "Lesson reminder", body: ar ? "لديك حصة قريباً" : "You have an upcoming lesson", read_at: null, created_at: "2026-12-28T08:00:00Z" }], meta: { total: 1, unread_count: 1 } })));
      await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale, country_code: "EG", timezone_id: "Africa/Cairo" } })));
      await page.route("**/api/v1/booking/available-slots*", (r) => r.fulfill(ok({ data: [slot] })));
      await page.route("**/api/v1/lessons/bk-1", (r) => r.fulfill(ok({ data: { id: bk.id, booking_id: bk.id, teacher_id: bk.teacher_id, learner_id: bk.learner_id, status: bk.status, starts_at: bk.starts_at, ends_at: bk.ends_at, meeting_url: bk.meeting_url, can_join: true, window_status: "open", recording_enabled: false, provider_status: "ready", attendance_state: "pending", attendance: null, report: null } })));
      await page.route("**/api/v1/lessons/bk-1/report", (r) => r.fulfill(ok({ data: { id: "rep-1", booking_id: "bk-1", status: "published", summary: ar ? "ممتاز" : "Excellent progress", attendance_status: "present", published_at: "2026-12-28T11:00:00Z" } })));
      await page.route("**/api/v1/lessons/bk-1/join", (r) => r.fulfill(ok({ data: { booking_id: "bk-1", can_join: true, window_status: "open", starts_at: bk.starts_at, ends_at: bk.ends_at, meeting_url: "https://meet.example.invalid/room" } })));
      await page.route("**/api/v1/me/checkout-quotes", async (r) => {
        quoteIdempotencyKey = await r.request().headerValue("idempotency-key");
        return r.fulfill(ok({ data: quote }, 201));
      });
      await page.route("**/api/v1/me/progress", (r) => r.fulfill(ok({ data: { total_lessons: 12, completed_lessons: 4, hours_learned: 6.0, current_streak: 3 } })));
      await page.route("**/api/v1/auth/register", (r) => r.fulfill(ok({ data: { user: { id: "u-1", name: "Amina Student", email: "amina@example.invalid" }, session_authenticated: true } }, 201)));

      // Step 1: Real client integration & routing — Programs list & Detail
      await page.goto("/programs");
      await expect(page.locator("html")).toHaveAttribute("dir", ar ? "rtl" : "ltr");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      await page.goto("/programs/quran-memorization");
      await expect(page.locator("html")).toHaveAttribute("dir", ar ? "rtl" : "ltr");

      // Step 2: Registration route (Real client form validation & mocked API contract)
      await page.goto("/register");
      await expect(page.getByRole("heading", { level: 1, name: ar ? "إنشاء حساب" : "Create account" })).toBeVisible();
      await page.locator("#reg-name").fill("Amina Student");
      await page.locator("#reg-email").fill("amina@example.invalid");
      await page.locator("#reg-password").fill("SecurePass123!");
      await page.locator("#reg-password-confirm").fill("SecurePass123!");
      await page.locator("#reg-timezone").selectOption("Africa/Cairo");
      const submitBtn = page.getByRole("button", { name: ar ? "إنشاء حساب" : "Create account" });
      await expect(submitBtn).toBeEnabled();
      await submitBtn.click();

      // Step 3: Learner Dashboard & Credits / Subscription (/learner)
      await page.goto("/learner");
      await expect(page.getByText("Quran 4 Lessons")).toBeVisible();
      await expect(page.getByText("Africa/Cairo")).toBeVisible();
      await expect(page.getByText(ar ? "الحصص المتبقية" : "Lessons remaining")).toBeVisible();
      await audit(page);

      // Step 4: Booking / Reschedule / Cancel (/learner/bookings)
      await page.goto("/learner/bookings");
      await page.getByRole("radio").first().check();
      await page.getByRole("button", { name: ar ? "تأكيد حجز الموعد" : "Confirm booking" }).click();
      await expect(page.getByRole("status").filter({ hasText: ar ? "تم تأكيد الحجز" : "confirmed" })).toBeVisible();
      expect(bookingIdempotencyKey).toMatch(/^usayd-/);
      await audit(page);

      // Step 5: Notifications & Subscription (/learner/subscription)
      await page.goto("/learner/subscription");
      await page.getByRole("button", { name: ar ? "طلب عرض سعر من الخادم" : "Request server quote" }).click();
      await expect(page.getByText("EGP 450.00")).toBeVisible();
      expect(quoteIdempotencyKey).toMatch(/^usayd-/);
      await audit(page);

      // Step 6: Classroom link & Published Report & Progress (/learner/lessons/bk-1)
      await page.goto("/learner/lessons/bk-1");
      await expect(page.getByText(ar ? "ممتاز" : "Excellent progress")).toBeVisible();
      await page.getByRole("button", { name: ar ? "التحقق من نافذة الدخول" : "Check join window" }).click();
      await expect(page.getByRole("link", { name: ar ? "فتح رابط الحصة الآمن" : "Open secure meeting link" })).toBeVisible();

      // Viewport overflow check
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await audit(page);
    });
  }
}
