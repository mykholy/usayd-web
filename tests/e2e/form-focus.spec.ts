import {test,expect} from "@playwright/test";
import {focusFirstInvalid} from "../../src/lib/forms/validation";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import ts from "typescript";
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

test("skips inert, aria-hidden, hidden-visibility and disabled fieldset controls",async({page})=>{
 await page.setContent('<form><div inert><input aria-invalid="true"></div><div aria-hidden="true"><input aria-invalid="true"></div><input style="visibility:hidden" aria-invalid="true"><fieldset disabled><input aria-invalid="true"></fieldset><fieldset tabindex="0" aria-invalid="true"></fieldset><label for="visible">Name</label><input id="visible" aria-invalid="true"></form>');
 expect(await page.locator("form").evaluate(focusFirstInvalid)).toBe(true);
 await expect(page.locator("#visible")).toBeFocused();
});
test("focuses an associated invalid control outside the form",async({page})=>{
 await page.setContent('<form id="details"><input aria-invalid="false"></form><label for="external">Name</label><input id="external" form="details" aria-invalid="true">');
 expect(await page.locator("form").evaluate(focusFirstInvalid)).toBe(true);
 await expect(page.locator("#external")).toBeFocused();
});

test("unmapped form errors focus only an in-form visible summary",async({page})=>{
 const source=readFileSync(resolve(process.cwd(),"src/lib/forms/validation.ts"),"utf8");
 const script=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 await page.setContent('<form><p id="summary" role="alert" tabindex="-1">Review your information.</p><label for="valid">Name</label><input id="valid"></form><p id="outside" tabindex="-1">Outside</p>');
 const result=await page.evaluate(async(code)=>{
  const blob=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));
  try{
   const {focusFormError}=await import(blob) as typeof import("../../src/lib/forms/validation");
   const form=document.querySelector("form")!;
   const summary=document.getElementById("summary")!;
   const outside=document.getElementById("outside")!;
   const rejectsOutside=!focusFormError(form,outside);
   const focused=focusFormError(form,summary)&&document.activeElement===summary;
   const field=document.getElementById("valid")!;
   field.setAttribute("aria-invalid","true");
   const prefersField=focusFormError(form,summary)&&document.activeElement===field;
   field.removeAttribute("aria-invalid");summary.hidden=true;
   const rejectsHidden=!focusFormError(form,summary);
   return {rejectsOutside,focused,prefersField,rejectsHidden};
  }finally{URL.revokeObjectURL(blob);}
 },script);
 expect(result).toEqual({rejectsOutside:true,focused:true,prefersField:true,rejectsHidden:true});
});
