import {test,expect} from "@playwright/test";
import axe from "axe-core";

for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("actual planned programs route "+locale+" "+theme,async({page,context,baseURL},testInfo)=>{
  if(!baseURL)throw Error("Missing test origin");
  await context.addCookies([{name:"usayd_locale",value:locale,url:baseURL},{name:"usayd_theme",value:theme,url:baseURL}]);
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:theme});
  for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:900});
   await page.goto("/programs");
   await expect(page.locator("html")).toHaveAttribute("dir",locale==="ar"?"rtl":"ltr");
   await expect(page.locator("html")).toHaveAttribute("data-theme",theme);
   await expect(page.getByRole("heading",{level:1,name:locale==="ar"?"البرامج":"Programs"})).toBeVisible();
   await expect(page.locator(".program-card")).toHaveCount(3);
   for(const link of await page.locator(".program-detail-link").all())await expect(link).toHaveAccessibleName(locale==="ar"?/^تفاصيل المسار: .+/:/^Explore track: .+/);
   await expect(page.getByRole("heading",{name:locale==="ar"?"الكتالوج والحجز غير متاحين حاليًا.":"The catalogue and booking are not available yet."})).toBeVisible();
   await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
   const expected=width<=760?1:width<=1100?2:3;
   expect(await page.locator(".program-grid").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBe(expected);
   for(const link of await page.getByRole("link").all()){
    const href=await link.getAttribute("href");
    if(href==="#main"){
     await expect(link).toHaveClass("usayd-skip-link");
     await expect(page.locator("main#main")).toHaveCount(1);
     await link.focus();
     await expect(link).toHaveCSS("clip-path","none");
    }else expect(href).toMatch(/^\/(programs(?:\/(quran-memorization|tajweed|arabic))?)?$/);
    const bounds=await link.boundingBox();expect(bounds?.height??0).toBeGreaterThanOrEqual(44);
   }
   await page.addScriptTag({content:axe.source});
   const result=await page.evaluate(async()=>await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
   expect(result.violations.map(v=>v.id)).toEqual([]);
   if(width===390||width===1440)await testInfo.attach("programs-"+width,{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
  }
  await page.getByRole("link",{name:locale==="ar"?"العودة للرئيسية":"Back to home"}).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link",{name:locale==="ar"?"استكشف المسارات المخطط لها":"Explore planned tracks"}).click();
  await expect(page).toHaveURL(/\/programs$/);
 });
}
