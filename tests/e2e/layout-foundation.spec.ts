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
  for (const path of ["/supervisor", "/unknown-route-xyz", "/unimplemented-dashboard"]) {
    expect((await request.get(path)).status()).toBe(404);
  }
  const admin = await request.get("/admin");
  expect(admin.status()).toBe(200);
  expect(await admin.text()).toMatch(/name="robots"[^>]*noindex/);
});

for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test(`keyboard skip navigation ${locale} ${theme}`,async({page,context,baseURL})=>{
  if(!baseURL)throw Error("Missing base URL");
  await context.addCookies([{name:"usayd_locale",value:locale,url:baseURL},{name:"usayd_theme",value:theme,url:baseURL}]);
  for(const width of [320,1440]){
   await page.setViewportSize({width,height:900});
   for(const path of ["/","/programs","/login","/unimplemented-screen"]){
    await page.goto(path);
    const skip=page.getByRole("link",{name:locale==="ar"?"انتقل إلى المحتوى الرئيسي":"Skip to main content",exact:true});
    await page.keyboard.press("Tab");await expect(skip).toBeFocused();
    await expect(skip).toHaveCSS("clip-path","none");
    await page.keyboard.press("Enter");await expect(page.getByRole("main")).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
   }
  }
 });
}
