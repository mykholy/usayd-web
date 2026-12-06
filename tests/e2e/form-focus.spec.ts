import {test,expect} from "@playwright/test";
import {focusFirstInvalid} from "../../src/lib/forms/validation";
test("focuses first visible enabled invalid field in RTL form, skips hidden/disabled controls",async({page})=>{
 await page.setContent('<html lang="ar" dir="rtl"><form><input aria-invalid="true" disabled><input aria-invalid="true" hidden><label for="first">الاسم</label><input id="first" aria-invalid="true"><label for="second">البريد</label><input id="second" aria-invalid="true"></form></html>');
 const found=await page.locator("form").evaluate(focusFirstInvalid);
 expect(found).toBe(true);
 await expect(page.locator("#first")).toBeFocused();
});
test("returns false when there are no invalid fields",async({page})=>{
 await page.setContent('<form><label for="valid">Name</label><input id="valid"></form>');
 expect(await page.locator("form").evaluate(focusFirstInvalid)).toBe(false);
});
