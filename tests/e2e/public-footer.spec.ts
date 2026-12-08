import { test, expect } from "@playwright/test";
import axe from "axe-core";

for (const locale of ["ar", "en"] as const) for (const theme of ["light", "dark"] as const) {
  test(`public footer ${locale} ${theme}`, async ({page, context, baseURL}) => {
    if (!baseURL) throw Error("Missing test origin");
    await context.addCookies([{name:"usayd_locale",value:locale,url:baseURL},{name:"usayd_theme",value:theme,url:baseURL}]);
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(footer).toHaveCount(1);
    await expect(footer).toContainText(locale==="ar"?"الحجز والاشتراك غير متاحين حاليًا":"Booking and enrollment are currently unavailable.");
    const link = footer.getByRole("link",{name:locale==="ar"?"البرامج":"Programs",exact:true});
    for (const width of [320,390,768,1024,1440]) {
      await page.setViewportSize({width,height:900});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
      const bounds=await link.boundingBox();
      expect(bounds?.height).toBeGreaterThanOrEqual(44);
      expect(bounds?.width).toBeGreaterThanOrEqual(44);
    }
    await page.addScriptTag({content:axe.source});
    const violations=await page.evaluate(async()=> (await (window as unknown as {axe:{run:(context:string)=>Promise<{violations:{id:string}[]}>}}).axe.run("footer")).violations.map(v=>v.id));
    expect(violations).toEqual([]);
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\\/programs$/);
  });
}
