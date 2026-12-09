import {test,expect} from "@playwright/test";
import axe from "axe-core";

const tracks=[
 {slug:"quran-memorization",ar:"حفظ القرآن الكريم",en:"Quran memorization"},
 {slug:"tajweed",ar:"تصحيح التلاوة والتجويد",en:"Recitation and Tajweed"},
 {slug:"arabic",ar:"تعليم اللغة العربية",en:"Arabic language"},
] as const;
for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("planned detail routes and visual states "+locale+" "+theme,async({page,context,baseURL},testInfo)=>{
  if(!baseURL)throw Error("Missing local origin");
  await context.addCookies([{name:"usayd_locale",value:locale,url:baseURL},{name:"usayd_theme",value:theme,url:baseURL}]);
  await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  await page.goto("/programs");
  await expect(page.locator(".program-detail-link")).toHaveCount(3);
  for(const track of tracks){
   await page.locator('.program-detail-link[href="/programs/'+track.slug+'"]').click();
   await expect(page).toHaveURL(new RegExp("/programs/"+track.slug+"$"));
   await expect(page.getByRole("heading",{level:1,name:track[locale]})).toBeVisible();
   await expect(page.locator(".program-timeline li")).toHaveCount(3);
   await expect(page.locator(".program-related li")).toHaveCount(2);
   await expect(page.getByRole("heading",{name:locale==="ar"?"التسجيل والحجز غير متاحين حاليًا.":"Enrollment and booking are not available yet."})).toBeVisible();
   await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
   for(const width of [320,390,768,1024,1440]){
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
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
    if(width===390||width===1440){
     await page.addScriptTag({content:axe.source});
     const result=await page.evaluate(async()=>await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
     expect(result.violations.map(v=>v.id)).toEqual([]);
     await testInfo.attach(track.slug+"-"+width,{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
    }
   }
   await page.getByRole("link",{name:locale==="ar"?"عرض جميع المسارات":"View all tracks"}).click();
   await expect(page).toHaveURL(/\/programs$/);
  }
  await page.goto("/programs/unknown-track");
  await expect(page.getByRole("heading",{level:1,name:locale==="ar"?"الصفحة غير موجودة":"Page not found"})).toBeVisible();
  await expect(page.locator(".program-detail-summary")).toHaveCount(0);
 });
}
