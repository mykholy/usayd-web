import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import axe from "axe-core";

const bk = { id: "bk-1", learner_id: "l-1", teacher_id: "teacher-1", slot_id: "slot-1", program_id: "prog-1", subscription_id: null, starts_at: "2026-12-28T10:00:00Z", ends_at: "2026-12-28T10:30:00Z", status: "confirmed", meeting_url: null };
const ok = (b: unknown, s = 200) => ({ status: s, contentType: "application/json", body: JSON.stringify(b) });
const prob = (s: number, detail = "Err") => ({ status: s, contentType: "application/problem+json", body: JSON.stringify({ type: "about:blank", title: "Err", status: s, detail, instance: "/api" }) });

const audit = async (p: Page) => {
  await p.addScriptTag({ content: axe.source });
  const r = await p.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }));
  expect(r.violations.map((v) => v.id)).toEqual([]);
};
const seed = (c: BrowserContext, url: string, l: "ar" | "en", t: "light" | "dark") =>
  c.addCookies([{ name: "usayd_locale", value: l, url }, { name: "usayd_theme", value: t, url }, { name: "XSRF-TOKEN", value: "xsrf-fx", url }]);

test("teacher records excused attendance successfully", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  let recordedStatus: string | null = null;
  await page.route("**/api/v1/bookings", (r) => r.fulfill(ok({ data: [bk] })));
  await page.route("**/api/v1/teacher/availability*", (r) => r.fulfill(ok({ data: [] })));
  await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale: "en", country_code: "EG", timezone_id: "Africa/Cairo" } })));
  await page.route("**/api/v1/lessons/bk-1/attendance", async (r) => {
    const body = r.request().postDataJSON() as { status: string };
    recordedStatus = body.status;
    return r.fulfill(ok({ data: { id: "att-1", booking_id: "bk-1", status: body.status, coverage_seconds: 1800 } }));
  });

  await page.goto("/teacher");
  await page.getByRole("button", { name: "Excused" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Attendance saved and lesson completed." })).toBeVisible();
  expect(recordedStatus).toBe("excused");
  await audit(page);
});

test("teacher lesson report handles 409 conflict stale revision gracefully", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale: "en", country_code: "EG", timezone_id: "Africa/Cairo" } })));
  await page.route("**/api/v1/lessons/bk-1/report", (r) => {
    if (r.request().method() === "POST") {
      return r.fulfill(prob(409, "REPORT_STALE_REVISION"));
    }
    return r.fulfill(prob(404));
  });

  await page.goto("/teacher/lessons/bk-1/report");
  await page.getByLabel("Attendance outcome").selectOption("present");
  await page.getByLabel("Note to learner").fill("Progressing well");
  await page.getByLabel("Tasks until next lesson").fill("Review rules");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status").filter({ hasText: "This report was updated elsewhere. Reload before saving." })).toBeVisible();
});

test("teacher adds and deletes availability slots", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  const slots: { id: string; teacher_id: string; starts_at: string; ends_at: string; status: string }[] = [];
  await page.route("**/api/v1/bookings", (r) => r.fulfill(ok({ data: [] })));
  await page.route("**/api/v1/teacher/availability", async (r) => {
    if (r.request().method() === "POST") {
      const b = r.request().postDataJSON() as { starts_at: string; ends_at: string };
      const newSlot = { id: "slot-new", teacher_id: "teacher-1", program_id: "prog-1", starts_at: b.starts_at, ends_at: b.ends_at, status: "open" };
      slots.push(newSlot);
      return r.fulfill(ok({ data: newSlot }, 201));
    }
    return r.fulfill(ok({ data: slots }));
  });
  await page.route("**/api/v1/teacher/availability/slot-new", async (r) => {
    if (r.request().method() === "DELETE") {
      const idx = slots.findIndex((s) => s.id === "slot-new");
      if (idx >= 0) slots.splice(idx, 1);
      return r.fulfill(ok({ data: { success: true } }));
    }
    return r.fulfill(prob(404));
  });
  await page.route("**/api/v1/me/preferences", (r) => r.fulfill(ok({ data: { locale: "en", country_code: "EG", timezone_id: "Africa/Cairo" } })));

  await page.goto("/teacher");
  await expect(page.getByText("No availability slots added yet.")).toBeVisible();
  await page.locator('input[type="datetime-local"]').fill("2026-12-29T14:00");
  await page.getByRole("button", { name: "Add open slot" }).click();
  await expect(page.getByRole("button", { name: "Delete" })).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No availability slots added yet.")).toBeVisible();
});
