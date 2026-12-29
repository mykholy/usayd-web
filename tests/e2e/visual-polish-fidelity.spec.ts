import { test, expect } from "@playwright/test";

const viewports = [375, 768, 1024, 1440, 1920] as const;
const locales = ["ar", "en"] as const;
const themes = ["light", "dark"] as const;
const routes = ["/", "/programs", "/programs/quran-memorization", "/login"] as const;

for (const route of routes) {
  for (const width of viewports) {
    for (const locale of locales) {
      for (const theme of themes) {
        test(`Visual Polish & Design Fidelity: ${route} @ ${width}px / ${locale} / ${theme}`, async ({ page, context, baseURL }, testInfo) => {
          if (!baseURL) throw new Error("A local Playwright baseURL is required");
          await page.setViewportSize({ width, height: 950 });
          await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
          await context.addCookies([
            { name: "usayd_locale", value: locale, url: baseURL },
            { name: "usayd_theme", value: theme, url: baseURL },
          ]);

          const response = await page.goto(route);
          expect(response?.status()).toBe(200);

          const html = page.locator("html");
          await expect(html).toHaveAttribute("lang", locale);
          await expect(html).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
          await expect(html).toHaveAttribute("data-theme", theme);

          await page.evaluate(() => document.fonts.ready.then(() => undefined));

          // Verify no horizontal overflow
          const layoutSize = await page.evaluate(() => ({
            viewport: document.documentElement.clientWidth,
            scroll: document.documentElement.scrollWidth,
          }));
          expect(layoutSize.scroll).toBeLessThanOrEqual(layoutSize.viewport);

          await testInfo.attach(`visual-polish-${route.replace(/\//g, "-") || "home"}-${width}-${locale}-${theme}`, {
            body: await page.screenshot({ fullPage: true, animations: "disabled" }),
            contentType: "image/png",
          });
        });
      }
    }
  }
}
