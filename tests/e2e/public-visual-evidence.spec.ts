import {test,expect} from "@playwright/test";

const screens=[
 {slug:"home",path:"/"},
 {slug:"programs",path:"/programs"},
 {slug:"quran",path:"/programs/quran-memorization"},
 {slug:"tajweed",path:"/programs/tajweed"},
 {slug:"arabic",path:"/programs/arabic"},
 {slug:"login-closed",path:"/login"},
] as const;

// Public-only local production build. No authenticated routes, API response
// fixtures, credentials, real users, traces or cookie exports in the artifact.
for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("public visual evidence "+locale+" "+theme,async({page,context,baseURL},testInfo)=>{
  if(baseURL!=="http://127.0.0.1:3000")throw Error("Visual evidence requires the isolated local build");
  const project=testInfo.project.name;
  if(project!=="chromium"&&project!=="mobile")throw Error("Unexpected browser project");
  const width=project==="mobile"?390:1440;
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
  await context.addCookies([{name:"usayd_locale",value:locale,url:baseURL},{name:"usayd_theme",value:theme,url:baseURL}]);
  let externalRequests=0;
  await page.route("**/*",async route=>{
   if(new URL(route.request().url()).origin===baseURL)await route.continue();
   else{externalRequests++;await route.abort();}
  });
  for(const screen of screens){
   const response=await page.goto(screen.path);
   expect(response?.status()).toBe(200);
   expect(new URL(page.url()).pathname).toBe(screen.path);
   await expect(page.locator("html")).toHaveAttribute("lang",locale);
   await expect(page.locator("html")).toHaveAttribute("dir",locale==="ar"?"rtl":"ltr");
   await expect(page.locator("html")).toHaveAttribute("data-theme",theme);
   await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
   await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
   await expect(page.locator("input:not([type=hidden]),textarea,[contenteditable=true]")).toHaveCount(0);
   await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
   await page.screenshot({path:testInfo.outputPath("public-"+screen.slug+"-"+locale+"-"+theme+"-"+width+".png"),fullPage:true,animations:"disabled"});
  }
  expect(externalRequests).toBe(0);
 });
}
