import {test,expect} from "@playwright/test";
test("canonical card and theme on unlaunched home at narrow width",async({page})=>{
 await page.setViewportSize({width:320,height:720}); await page.goto("/");
 await expect(page.locator(".u-card")).toBeVisible();
 await expect(page.locator("body")).toHaveCSS("background-color","rgb(251, 247, 238)");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
