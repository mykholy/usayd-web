import {test,expect} from "@playwright/test";
import axe from "axe-core";

for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("public navigation and display settings "+locale+" "+theme,async({page,context,baseURL},testInfo)=>{
  if(!baseURL)throw Error("Missing test origin");
  await context.addCookies([{name:"usayd_locale",value:locale,url:baseURL},{name:"usayd_theme",value:theme,url:baseURL},{name:"usayd_market",value:"EG",url:baseURL},{name:"usayd_currency",value:"EGP",url:baseURL},{name:"usayd_timezone",value:"Africa/Cairo",url:baseURL}]);
  await page.setViewportSize({width:320,height:900});await page.goto("/");
  const mobile=page.locator(".usayd-public-mobile-nav");
  await expect(mobile).toBeVisible();await expect(page.locator(".usayd-public-desktop-nav")).toBeHidden();
  await expect(mobile.locator("nav")).toBeHidden();
  await mobile.locator("summary").focus();await page.keyboard.press("Enter");
  await expect(mobile.locator("nav")).toBeVisible();
  await mobile.getByRole("link",{name:locale==="ar"?"البرامج":"Programs"}).click();
  await expect(page).toHaveURL(/\/programs$/);
  await page.locator(".program-detail-link").first().click();
  await expect(page).toHaveURL(/\/programs\/quran-memorization$/);
  const settings=page.locator(".usayd-public-settings");
  await settings.locator("summary").focus();await page.keyboard.press("Enter");
  await expect(settings.locator(".usayd-public-settings-panel")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  // Next streams route metadata after client navigation. Assert the new title before auditing.
  await expect(page).toHaveTitle(locale==="ar"?"حفظ القرآن الكريم | أكاديمية أُسَيْد":"Quran memorization | Usayd Academy");
  await page.addScriptTag({content:axe.source});
  const audit=await page.evaluate(async()=>await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
  expect(audit.violations.map(v=>v.id)).toEqual([]);
  await testInfo.attach("mobile-open-settings",{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
  await settings.getByRole("button",{name:locale==="ar"?"English":"العربية",exact:true}).click();
  await expect(page.locator("html")).toHaveAttribute("lang",locale==="ar"?"en":"ar");
  await expect(page).toHaveURL(/\/programs\/quran-memorization$/);
  if(!(await settings.getAttribute("open")!==null))await settings.locator("summary").click();
  await settings.getByRole("button",{name:locale==="ar"?(theme==="dark"?"Light":"Dark"):(theme==="dark"?"فاتح":"داكن"),exact:true}).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme",theme==="dark"?"light":"dark");
  for(const [name,value] of [["usayd_market","EG"],["usayd_currency","EGP"],["usayd_timezone","Africa/Cairo"]])expect((await context.cookies()).find(c=>c.name===name)?.value).toBe(value);
  await page.setViewportSize({width:1440,height:900});
  await expect(mobile).toBeHidden();await expect(page.locator(".usayd-public-desktop-nav")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  await page.locator(".usayd-public-brand").click();await expect(page).toHaveURL(/\/$/);
 });
}
