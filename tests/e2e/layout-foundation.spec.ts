import { test, expect } from "@playwright/test";

for (const locale of ["ar", "en"] as const) {
  test(`localized 404 remains safe: ${locale}`, async ({ page, context, baseURL }) => {
    if (!baseURL) throw new Error("Missing baseURL");
    await context.addCookies([{ name: "usayd_locale", value: locale, url: baseURL }]);
    await page.setViewportSize({ width: 320, height: 800 });
    const response = await page.goto("/unimplemented-screen");
    expect(response?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
    await expect(page.getByRole("heading", { level: 1, name: locale === "ar" ? "الصفحة غير موجودة" : "Page not found" })).toBeVisible();
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.getByRole("link", { name: locale === "ar" ? "العودة للرئيسية" : "Back to home" }).click();
    await expect(page).toHaveURL("/");
  });
}

test("unimplemented protected and auth routes do not expose fake dashboards", async ({ request }) => {
  for (const path of ["/login", "/app", "/teach", "/supervisor", "/admin"]) {
    expect((await request.get(path)).status()).toBe(404);
  }
});
