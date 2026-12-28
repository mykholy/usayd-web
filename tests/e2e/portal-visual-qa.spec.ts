import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import axe from "axe-core";

const viewports = [
  { width: 375, height: 812, name: "mobile" },
  { width: 768, height: 1024, name: "tablet" },
  { width: 1024, height: 768, name: "desktop-compact" },
  { width: 1440, height: 900, name: "desktop-wide" },
] as const;

const auditA11y = async (page: Page) => {
  await page.addScriptTag({ content: axe.source });
  const result = await page.evaluate(async () => {
    return (window as unknown as { axe: typeof axe }).axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    });
  });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
};

const seedAuth = (context: BrowserContext, baseURL: string, locale: "ar" | "en", theme: "light" | "dark") =>
  context.addCookies([
    { name: "usayd_locale", value: locale, url: baseURL },
    { name: "usayd_theme", value: theme, url: baseURL },
    { name: "XSRF-TOKEN", value: "portal-xsrf-token", url: baseURL },
  ]);

for (const vp of viewports) {
  for (const locale of ["ar", "en"] as const) {
    const theme = locale === "ar" ? "light" : "dark";
    test(`USYD-532 Portal Visual QA - ${vp.name} (${vp.width}x{vp.height}) - ${locale} / ${theme}`, async ({ page, context, baseURL }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await seedAuth(context, baseURL!, locale, theme);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });

      // Mock learner/teacher/admin endpoints
      const slot = { id: "slot-v1", teacher_id: "t-1", program_id: "p-1", starts_at: "2026-12-28T10:00:00Z", ends_at: "2026-12-28T10:30:00Z", status: "available" };
      const bk = { id: "bk-v1", learner_id: "l-1", teacher_id: "t-1", slot_id: "slot-v1", program_id: "p-1", subscription_id: "sub-1", starts_at: slot.starts_at, ends_at: slot.ends_at, status: "confirmed", meeting_url: "https://meet.example.invalid/room" };
      const sub = { id: "sub-1", plan_code: "quran-4", status: "active", credits_remaining: 4, currency_code: "EGP", current_period_start: "2026-12-01T00:00:00Z", current_period_end: "2027-01-01T00:00:00Z" };

      await page.route("**/api/v1/bookings", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [bk] }) }));
      await page.route("**/api/v1/subscriptions", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [sub] }) }));
      await page.route("**/api/v1/public/pricing*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], meta: {} }) }));
      await page.route("**/api/v1/public/markets", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], meta: {} }) }));
      await page.route("**/api/v1/me/notifications", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], meta: { total: 0, unread_count: 0 } }) }));
      await page.route("**/api/v1/me/preferences", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { locale, country_code: "EG", timezone_id: "Africa/Cairo" } }) }));
      await page.route("**/api/v1/booking/available-slots*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [slot] }) }));

      // Visit learner dashboard
      await page.goto("/learner");
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

      // Take visual screenshot artifact
      await page.screenshot({ path: `/tmp/wt-ui-ux-dashboards/screenshot-learner-${vp.name}-${locale}-${theme}.png`, fullPage: true });

      // Verify layout overflow is zero (no horizontal scrollbar issue)
      const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      expect(noOverflow).toBe(true);

      // Run axe accessibility audit
      await auditA11y(page);
    });
  }
}
