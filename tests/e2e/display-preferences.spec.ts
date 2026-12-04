import {test,expect} from "@playwright/test";
test("language and theme persist independently, never modify market or timezone cookies",async({page,context})=>{
 await context.addCookies([{name:"usayd_market",value:"EG",url:"http://127.0.0.1:3000"},{name:"usayd_timezone",value:"Africa/Cairo",url:"http://127.0.0.1:3000"},{name:"usayd_currency",value:"EGP",url:"http://127.0.0.1:3000"}]);
 await page.goto("/");
 await page.getByRole("button",{name:"English"}).click();
 await expect(page.locator("html")).toHaveAttribute("lang","en");
 await expect(page.locator("html")).toHaveAttribute("dir","ltr");
 await page.getByRole("button",{name:"Dark",exact:true}).click();
 await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
 await expect(page.locator("body")).toHaveCSS("background-color","rgb(10, 27, 30)");
 await page.reload();
 await expect(page.getByRole("heading",{name:"Usayd Academy"})).toBeVisible();
 const cookies=await context.cookies();
 for(const [name,value] of [["usayd_market","EG"],["usayd_timezone","Africa/Cairo"],["usayd_currency","EGP"]]) expect(cookies.find(c=>c.name===name)?.value).toBe(value);
 await page.getByRole("button",{name:"العربية"}).click();
 await expect(page.locator("html")).toHaveAttribute("dir","rtl");
 await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
});
test("auto follows device and invalid cookies fall back safely",async({page,context})=>{
 await context.addCookies([{name:"usayd_locale",value:"invalid",url:"http://127.0.0.1:3000"},{name:"usayd_theme",value:"invalid",url:"http://127.0.0.1:3000"}]);
 await page.emulateMedia({colorScheme:"dark"});await page.goto("/");
 await expect(page.locator("html")).toHaveAttribute("lang","ar");
 await expect(page.locator("html")).toHaveAttribute("data-theme","auto");
 await expect(page.locator("body")).toHaveCSS("background-color","rgb(10, 27, 30)");
 await page.emulateMedia({colorScheme:"light"});
 await expect(page.locator("body")).toHaveCSS("background-color","rgb(251, 247, 238)");
});
