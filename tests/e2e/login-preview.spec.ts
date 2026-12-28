import {test,expect} from "@playwright/test";
import axe from "axe-core";

for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("closed login screen remains accessible and cannot collect credentials "+locale+" "+theme,async({page,context,baseURL},testInfo)=>{
  if(!baseURL)throw Error("Missing local origin");
  await context.addCookies([{name:"usayd_locale",value:locale,url:baseURL},{name:"usayd_theme",value:theme,url:baseURL}]);
  await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  await page.goto("/");
  await page.getByRole("link",{name:locale==="ar"?"تسجيل الدخول — غير متاح حاليًا":"Sign in — currently unavailable"}).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading",{level:1,name:locale==="ar"?"تسجيل الدخول":"Sign in"})).toBeVisible();
  await expect(page.getByRole("status")).toContainText(locale==="ar"?"تسجيل الدخول غير متاح حاليًا.":"Sign in is currently unavailable.");
  await expect(page.locator("input:not([type=hidden]),textarea,[contenteditable=true]")).toHaveCount(0);
  await expect(page.locator("form")).toHaveCount(2);
  await expect(page.locator(".login-panel input,.login-panel form,.login-locked-fields")).toHaveCount(0);
  for(const field of await page.locator("input[type=hidden]").all())expect(await field.getAttribute("name")).toMatch(/^\$ACTION_/);
  await expect(page.getByRole("button",{name:locale==="ar"?"تسجيل الدخول":"Sign in",exact:true})).toBeDisabled();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
  for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:900});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
   await expect(page.locator("html")).toHaveAttribute("dir",locale==="ar"?"rtl":"ltr");
   await expect(page.locator("html")).toHaveAttribute("data-theme",theme);
   for(const control of await page.locator("a,button:not([disabled])").all()){
    const bounds=await control.boundingBox();expect(bounds?.height??0).toBeGreaterThanOrEqual(44);expect(bounds?.width??0).toBeGreaterThanOrEqual(44);
   }
   if(width<=390){
    const statusBounds=await page.getByRole("status").boundingBox();
    expect(statusBounds).not.toBeNull();
    expect(statusBounds!.y+statusBounds!.height).toBeLessThanOrEqual(900);
   }
   if(width===390||width===1440){
    await page.addScriptTag({content:axe.source});
    const result=await page.evaluate(async()=>await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
    expect(result.violations.map(v=>v.id)).toEqual([]);
    await testInfo.attach("login-"+width,{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
   }
  }
  await page.getByRole("button",{name:locale==="ar"?"English":"العربية",exact:true}).click();
  await expect(page.locator("html")).toHaveAttribute("lang",locale==="ar"?"en":"ar");
  await expect(page.locator("input:not([type=hidden]),textarea,[contenteditable=true]")).toHaveCount(0);
  await page.getByRole("link",{name:locale==="ar"?"Explore planned programs":"استكشف البرامج المخطّط لها"}).click();
  await expect(page).toHaveURL(/\/programs$/);
 });
}

test("closed login screen remains closed even if ?staging=1 or staging cookies are passed", async ({page, context, baseURL}) => {
  if(!baseURL) throw Error("Missing local origin");
  await context.addCookies([
    { name: "usayd_staging_login", value: "true", url: baseURL },
    { name: "usayd_staging_session", value: "forged", url: baseURL },
  ]);
  await page.goto("/login?staging=1");
  await expect(page).toHaveURL(/\/login\?staging=1$/);
  await expect(page.getByRole("status")).toContainText(/Sign in is currently unavailable|تسجيل الدخول غير متاح حاليًا/);
  await expect(page.getByRole("button", { name: /Sign in|تسجيل الدخول/, exact: true })).toBeDisabled();
});
