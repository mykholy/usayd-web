import {test,expect} from "@playwright/test";
for(const locale of ["ar","en"] as const){
 test("actual prelaunch marketing home exposes only planned information "+locale,async({page,context,baseURL})=>{
  if(!baseURL)throw new Error("Missing local origin");
  await context.addCookies([{name:"usayd_locale",value:locale,url:baseURL}]);
  await page.goto("/");
  await expect(page.getByRole("heading",{name:locale==="ar"?"البرامج التي نعمل على تجهيزها":"Programs we are preparing"})).toBeVisible();
  await expect(page.locator(".prelaunch-programs li")).toHaveCount(3);
  await expect(page.locator(".prelaunch-steps li")).toHaveCount(3);
  await expect(page.locator(".prelaunch-home a")).toHaveCount(5);
  await expect(page.locator(".prelaunch-home a[href=\"/programs\"]")).toHaveCount(1);
  await expect(page.locator(".prelaunch-home a[href=\"/login\"]")).toHaveCount(1);
  await expect(page.locator(".prelaunch-hero-actions a")).toHaveAttribute("href","/programs");
  await expect(page.locator(".prelaunch-track-link")).toHaveCount(3);
  const heroLink=page.locator(".prelaunch-hero-actions a");
  await heroLink.focus();
  await expect(heroLink).toHaveCSS("outline-color","rgb(240, 194, 95)");
  await expect(heroLink).toHaveCSS("outline-style","solid");
  const faq=page.locator(".prelaunch-faq details").first();
  await expect(faq.locator("p")).toBeHidden();
  await faq.locator("summary").focus();await page.keyboard.press("Enter");
  await expect(faq.locator("p")).toBeVisible();
  await page.keyboard.press("Enter");await expect(faq.locator("p")).toBeHidden();
  await page.locator(".prelaunch-track-link").first().click();await expect(page).toHaveURL(/\/programs\/quran-memorization$/);
  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
  await expect(page.getByText(locale==="ar"?"التسجيل غير متاح حالياً.":"Registration is currently closed.",{exact:true})).toBeVisible();
 });
}
