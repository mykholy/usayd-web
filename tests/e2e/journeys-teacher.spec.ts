import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import axe from "axe-core";

const bkConfirmed = { id: "bk-conf", learner_id: "l-1", teacher_id: "teacher-1", slot_id: "slot-1", program_id: "prog-1", subscription_id: "sub-1", starts_at: "2026-12-28T10:00:00Z", ends_at: "2026-12-28T10:30:00Z", status: "confirmed", meeting_url: "https://meet.example.invalid/room" };
const bkCancelled = { id: "bk-canc", learner_id: "l-2", teacher_id: "teacher-1", slot_id: "slot-2", program_id: "prog-1", subscription_id: "sub-2", starts_at: "2026-12-28T11:00:00Z", ends_at: "2026-12-28T11:30:00Z", status: "cancelled", meeting_url: null };
const slot = { id: "slot-1", teacher_id: "teacher-1", program_id: "prog-1", starts_at: "2026-12-28T10:00:00Z", ends_at: "2026-12-28T10:30:00Z", status: "available" };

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
    test(`teacher complete journey (${locale}, ${width}px viewport)`, async ({ page, context, baseURL }) => {
      if (!baseURL) throw new Error("Missing test baseURL");
      const ar = locale === "ar", theme = ar ? "light" : "dark";
      await seedSession(context, baseURL, locale, theme);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });

      const reportCalls: { status: string; key: string | null }[] = [];

      await page.route("**/api/v1/bookings", (r) => r.fulfill(ok({ data: [bkConfirmed, bkCancelled] })));
      await page.route("**/api/v1/teacher/availability*", (r) => r.fulfill(ok({ data: [slot] })));
      await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale, country_code: "EG", timezone_id: "Africa/Cairo" } })));
      await page.route("**/api/v1/lessons/bk-conf/report", async (r) => {
        if (r.request().method() === "POST") {
          const body = r.request().postDataJSON() as { status: string; summary: string; homework: string; attendance_status: string };
          reportCalls.push({ status: body.status, key: await r.request().headerValue("idempotency-key") });
          return r.fulfill(ok({ data: { id: "rep-1", booking_id: "bk-conf", ...body, published_at: body.status === "published" ? "2026-12-28T11:00:00Z" : null } }, 201));
        }
        return r.fulfill(prob(404));
      });

      // Step 1: Teacher Dashboard & Schedule / Assigned Students (/teacher)
      await page.goto("/teacher");
      await expect(page.locator("html")).toHaveAttribute("dir", ar ? "rtl" : "ltr");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await expect(page.getByText("Africa/Cairo").first()).toBeVisible();

      // Classroom link visibility: visible on confirmed, hidden on cancelled
      const confirmedCard = page.locator(".u-portal-booking-item").filter({ hasText: "bk-conf" });
      const cancelledCard = page.locator(".u-portal-booking-item").filter({ hasText: "bk-canc" });
      await expect(confirmedCard).toBeVisible();
      await expect(cancelledCard).toBeVisible();
      await expect(confirmedCard.getByRole("link", { name: /classroom|غرفة الفصل/i })).toBeVisible();
      await expect(cancelledCard.getByRole("link", { name: /classroom|غرفة الفصل/i })).toHaveCount(0);

      await expect(confirmedCard.getByRole("link", { name: ar ? "تحرير التقرير" : "Edit report" })).toBeVisible();
      await audit(page);

      // Step 2: Evaluation Rubric, Attendance & Draft->Publish Report (/teacher/lessons/bk-conf/report)
      await page.goto("/teacher/lessons/bk-conf/report");
      await page.getByLabel(ar ? "حالة الحضور" : "Attendance outcome").selectOption("present");
      await page.getByLabel(ar ? "ملاحظة للمتعلم" : "Note to learner").fill("Solid Quran recitation and Tajweed applied.");
      await page.getByLabel(ar ? "واجب الحصة القادمة" : "Tasks until next lesson").fill("Review Surah Al-Mulk ayat 1-10");
      
      // Save Draft
      await page.getByRole("button", { name: ar ? "حفظ المسودة" : "Save draft" }).click();
      await expect(page.getByRole("status").filter({ hasText: ar ? "تم حفظ المسودة" : "Draft saved" })).toBeVisible();

      // Publish Report
      await page.getByRole("button", { name: ar ? "نشر التقرير" : "Publish report" }).click();
      await expect(page.getByText(ar ? "تأكيد نشر التقرير" : "Confirm report publication")).toBeVisible();
      await page.getByRole("button", { name: ar ? "تأكيد النشر الآن" : "Confirm publish" }).click();
      await expect(page.getByRole("status").filter({ hasText: ar ? "تم نشر التقرير" : "Report published" })).toBeVisible();

      expect(reportCalls.map((x) => x.status)).toEqual(["draft", "published"]);
      expect(reportCalls.every((x) => /^usayd-/.test(x.key ?? ""))).toBe(true);

      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await audit(page);
    });
  }
}
