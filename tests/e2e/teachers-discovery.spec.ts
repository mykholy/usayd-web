import { test, expect } from "@playwright/test";
import axe from "axe-core";

test.describe("Teachers Discovery & Availability E2E", () => {
  test.beforeEach(async ({ page, context, baseURL }) => {
    if (!baseURL) throw Error("Missing base URL");
    await context.addCookies([{ name: "usayd_locale", value: "en", url: baseURL }]);

    // Mock GET /api/v1/teachers (exact list endpoint)
    await page.route(/\/api\/v1\/teachers(\?.*)?$/, async (route) => {
      const url = new URL(route.request().url());
      const q = url.searchParams.get("q") || "";
      const teachers = [
        {
          id: 1,
          display_name_ar: "الشيخ أحمد المنشاوي",
          display_name_en: "Sheikh Ahmed Al-Menshawi",
          bio_ar: "متخصص في القراءات العشر وصوتيات القرآن الكريم.",
          bio_en: "Specialized in Ten Qira'at and Quran phonetics.",
          languages: ["ar", "en"],
          is_verified: true,
        },
        {
          id: 2,
          display_name_ar: "الدكتورة فاطمة الزهراء",
          display_name_en: "Dr. Fatima Al-Zahra",
          bio_ar: "دكتوراه في الفقه المقارن وعلوم التجويد.",
          bio_en: "Ph.D. in comparative Fiqh and Tajweed sciences.",
          languages: ["ar"],
          is_verified: true,
        },
      ];
      const filtered = q
        ? teachers.filter(
            (t) =>
              t.display_name_en.toLowerCase().includes(q.toLowerCase()) ||
              t.display_name_ar.includes(q)
          )
        : teachers;

      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: filtered,
          meta: { total: filtered.length, per_page: 12, current_page: 1, last_page: 1 },
        }),
      });
    });

    // Mock GET /api/v1/public/timezones
    await page.route(/\/api\/v1\/public\/timezones(\?.*)?$/, async (route) => {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            { id: "UTC", city_label_en: "Coordinated Universal Time", utc_offset_now: "+00:00" },
            { id: "Africa/Cairo", city_label_en: "Cairo", city_label_ar: "القاهرة", utc_offset_now: "+02:00" },
            { id: "Asia/Riyadh", city_label_en: "Riyadh", city_label_ar: "الرياض", utc_offset_now: "+03:00" },
          ],
        }),
      });
    });

    // Mock GET /api/v1/teachers/{id}/availability (returns 401 when unauthenticated)
    await page.route(/\/api\/v1\/teachers\/\d+\/availability(\?.*)?$/, async (route) => {
      const authHeader = route.request().headers()["authorization"];
      if (!authHeader) {
        return route.fulfill({
          status: 401,
          contentType: "application/problem+json",
          body: JSON.stringify({
            type: "https://usayd.academy/errors/unauthenticated",
            title: "Unauthenticated",
            status: 401,
            code: "UNAUTHENTICATED",
            message: "Authentication required",
          }),
        });
      }

      const tomorrow = new Date(Date.now() + 86400000).toISOString();
      const endTomorrow = new Date(Date.now() + 86400000 + 3600000).toISOString();
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            {
              id: 101,
              teacher_id: 1,
              program_id: 1,
              starts_at: tomorrow,
              ends_at: endTomorrow,
              status: "open",
            },
          ],
        }),
      });
    });
  });

  test("teachers directory renders search, filters and cards", async ({ page }) => {
    await page.goto("/teachers");
    await expect(page.getByRole("heading", { name: "Academy Teachers" })).toBeVisible();
    await expect(page.getByText("Sheikh Ahmed Al-Menshawi")).toBeVisible();
    await expect(page.getByText("Dr. Fatima Al-Zahra")).toBeVisible();

    // Test search filter — wait for filtered response before asserting
    const searchResp = page.waitForResponse((r) => r.url().includes("/api/v1/teachers") && r.url().includes("q=Menshawi"));
    await page.getByPlaceholder("Search by name...").fill("Menshawi");
    await searchResp;
    await expect(page.getByText("Sheikh Ahmed Al-Menshawi")).toBeVisible();
    await expect(page.getByText("Dr. Fatima Al-Zahra")).not.toBeVisible();
  });

  test("teacher detail page renders profile and 401 auth sign-in guard when unauthenticated", async ({ page }) => {
    await page.goto("/teachers/1");
    await expect(page.getByRole("heading", { name: "Sheikh Ahmed Al-Menshawi" })).toBeVisible();
    await expect(page.getByText("Sign in required to view availability")).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign In" })).toHaveAttribute("href", "/login");
  });

  test("accessibility scan passes on teachers directory and detail", async ({ page }) => {
    await page.goto("/teachers");
    await expect(page.getByText("Sheikh Ahmed Al-Menshawi")).toBeVisible();
    await page.addScriptTag({ content: axe.source });
    const result = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
    expect(result.violations).toEqual([]);

    await page.goto("/teachers/1");
    await expect(page.getByRole("heading", { name: "Sheikh Ahmed Al-Menshawi" })).toBeVisible();
    await expect(page.getByText("Sign in required to view availability")).toBeVisible();
    await page.addScriptTag({ content: axe.source });
    const detailResult = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
    expect(detailResult.violations).toEqual([]);
  });

  test("Arabic locale renders RTL and translated copy", async ({ page, context, baseURL }) => {
    if (!baseURL) throw Error("Missing base URL");
    await context.addCookies([{ name: "usayd_locale", value: "ar", url: baseURL }]);
    await page.goto("/teachers");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { name: "معلمو الأكاديمية" })).toBeVisible();
  });
});
