import { test, expect } from "@playwright/test";
import axe from "axe-core";

const widths = [320, 390, 768, 1440] as const;
const locales = ["ar", "en"] as const;
const themes = ["light", "dark"] as const;
const copy = {
  ar: { heading: "أكاديمية أُسَيْد", language: "لغة الواجهة", appearance: "المظهر", closed: "التسجيل غير متاح حالياً." },
  en: { heading: "Usayd Academy", language: "Interface language", appearance: "Appearance", closed: "Registration is currently closed." },
} as const;

// Test the real pre-launch route; do not substitute the 169 unimplemented screens.
for (const width of widths) {
  for (const locale of locales) {
    for (const theme of themes) {
      test(`availability: ${width}px / ${locale} / ${theme}`, async ({ page, context, baseURL }, testInfo) => {
        if (!baseURL) throw new Error("A local Playwright baseURL is required");
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
        await context.addCookies([
          { name: "usayd_locale", value: locale, url: baseURL },
          { name: "usayd_theme", value: theme, url: baseURL },
        ]);
        const response = await page.goto("/");
        expect(response?.status()).toBe(200);
        const html = page.locator("html");
        await expect(html).toHaveAttribute("lang", locale);
        await expect(html).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
        await expect(html).toHaveAttribute("data-theme", theme);
        await expect(page.locator("body")).toHaveCSS("background-color", theme === "dark" ? "rgb(10, 27, 30)" : "rgb(251, 247, 238)");
        const main = page.getByRole("main");
        await expect(main.getByRole("heading", { level: 1, name: copy[locale].heading })).toBeVisible();
        await expect(main.getByText(copy[locale].closed, { exact: true })).toBeVisible();
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

        for (const name of [copy[locale].language, copy[locale].appearance]) {
          const group = main.getByRole("group", { name });
          await expect(group).toBeVisible();
          await expect(group.locator('button[aria-pressed="true"]')).toHaveCount(1);
        }

        const buttons = main.getByRole("button");
        await expect(buttons).toHaveCount(5);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const size = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
        expect(size.viewport).toBe(width);
        expect(size.scroll).toBeLessThanOrEqual(size.viewport);
        for (const button of await buttons.all()) {
          await expect(button).toBeVisible();
          await expect(button).toHaveAccessibleName(/\S/);
          const bounds = await button.boundingBox();
          expect(bounds).not.toBeNull();
          expect(bounds!.width).toBeGreaterThanOrEqual(44);
          expect(bounds!.height).toBeGreaterThanOrEqual(44);
        }

        await page.addScriptTag({ content: axe.source });
        const results = await page.evaluate(async () => {
          const engine = (window as unknown as { axe: typeof axe }).axe;
          return engine.run(document, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
          });
        });
        await testInfo.attach("axe-report", { body: JSON.stringify(results, null, 2), contentType: "application/json" });
        await testInfo.attach("screen", { body: await page.screenshot({ fullPage: true, animations: "disabled" }), contentType: "image/png" });
        expect(results.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(node => node.target) }))).toEqual([]);

        // Tab through actual controls; focus must stay visible in both directions.
        const mainButtons=await buttons.all();
        // The public navigation now precedes the main controls in DOM/focus order.
        // Traverse every header tab stop before testing the five preference controls.
        await page.keyboard.press("Tab");
        await expect(page.locator(".usayd-skip-link")).toBeFocused();
        await expect(page.locator(".usayd-skip-link")).toHaveCSS("clip-path","none");
        const headerStops=page.locator(".usayd-public-header").locator("a:visible,summary:visible");
        for(const stop of await headerStops.all()){
          await page.keyboard.press("Tab");await expect(stop).toBeFocused();
        }
        await page.keyboard.press("Tab");
        await expect(page.locator(".prelaunch-hero-actions a")).toBeFocused();
        for (const button of mainButtons) {
          await page.keyboard.press("Tab");
          await expect(button).toBeFocused();
          await expect(button).toHaveCSS("outline-style", "solid");
          await expect(button).toHaveCSS("outline-width", "2px");
        }
      });
    }
  }
}
