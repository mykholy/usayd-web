import {test,expect} from "@playwright/test";
for(const locale of ["ar","en"] as const){
 test("actual prelaunch marketing home exposes only planned information "+locale,async({page,context,baseURL})=>{
  if(!baseURL)throw new Error("Missing local origin");
  await context.addCookies([{name:"usayd_locale",value:locale,url:baseURL}]);
  await page.goto("/");
  await expect(page.getByRole("heading",{name:locale==="ar"?"البرامج التي نعمل على تجهيزها":"Programs we are preparing"})).toBeVisible();
  await expect(page.locator(".prelaunch-programs li")).toHaveCount(3);
  await expect(page.locator(".prelaunch-steps li")).toHaveCount(3);
  await expect(page.locator(".prelaunch-home a")).toHaveCount(2);
  await expect(page.locator(".prelaunch-home a[href=\"/programs\"]")).toHaveCount(1);
  await expect(page.locator(".prelaunch-home a[href=\"/login\"]")).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
  await expect(page.getByText(locale==="ar"?"التسجيل غير متاح حالياً.":"Registration is currently closed.",{exact:true})).toBeVisible();
 });
}
