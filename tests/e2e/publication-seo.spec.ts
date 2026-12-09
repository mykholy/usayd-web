import {test,expect} from "@playwright/test";
test("prelaunch crawler endpoints and noindex are consistent",async({page,request})=>{
 const robots=await request.get("/robots.txt");
 expect(robots.status()).toBe(200);
 expect(await robots.text()).toMatch(/Disallow:\s*\//);
 expect(await robots.text()).not.toMatch(/Sitemap:/i);
 const sitemap=await request.get("/sitemap.xml");
 expect(sitemap.status()).toBe(200);
 expect(await sitemap.text()).not.toContain("<loc>");
 await page.goto("/");
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
 await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
 await expect(page).toHaveTitle("أكاديمية أُسَيْد");
 await page.getByRole("button",{name:"English"}).click();
 await expect(page).toHaveTitle("Usayd Academy");
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
 await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});

for(const locale of ["ar","en"] as const){
 test("localized preview metadata remains closed on all routes "+locale,async({page,context,baseURL})=>{
  if(!baseURL)throw Error("Missing local origin");
  await context.addCookies([{name:"usayd_locale",value:locale,url:baseURL}]);
  const brand=locale==="ar"?"أكاديمية أُسَيْد":"Usayd Academy";
  const routes=[
   ["/programs",locale==="ar"?"البرامج":"Programs"],
   ["/programs/quran-memorization",locale==="ar"?"حفظ القرآن الكريم":"Quran memorization"],
   ["/programs/tajweed",locale==="ar"?"تصحيح التلاوة والتجويد":"Recitation and Tajweed"],
   ["/programs/arabic",locale==="ar"?"تعليم اللغة العربية":"Arabic language"],
   ["/login",locale==="ar"?"تسجيل الدخول":"Sign in"],
  ];
  for(const [path,title] of routes){
   await page.goto(path);await expect(page).toHaveTitle(title+" | "+brand);
   await expect(page.locator('meta[name="description"]')).toHaveAttribute("content",locale==="ar"?/التسجيل غير متاح/:/registration is currently closed/);
   await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
   await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  }
  await page.goto("/programs/untrusted-slug");
  await expect(page).not.toHaveTitle(/untrusted-slug/);
  // Next.js adds a separate noindex tag when notFound() is streamed.
  const directives=await page.locator('meta[name="robots"]').evaluateAll(tags=>tags.map(tag=>tag.getAttribute("content")??""));
  expect(directives.length).toBeGreaterThan(0);
  for(const directive of directives)expect(directive.split(",").map(value=>value.trim())).toContain("noindex");
 });
}
