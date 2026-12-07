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
