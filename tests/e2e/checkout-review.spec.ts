import {test,expect} from "@playwright/test";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {resolve,join} from "node:path";
import {createRequire} from "node:module";
import ts from "typescript";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import axe from "axe-core";
const dir=mkdtempSync(join(process.cwd(),".checkout-review-e2e-"));
const modulePath=join(dir,"component.cjs");
let ui:typeof import("../../src/components/journey/checkout-review");
try{
 const source=readFileSync(resolve(process.cwd(),"src/components/journey/checkout-review.tsx"),"utf8");
 writeFileSync(modulePath,ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText);
 ui=createRequire(modulePath)(modulePath) as typeof import("../../src/components/journey/checkout-review");
}finally{rmSync(dir,{recursive:true,force:true});}
const {CheckoutReview}=ui;
for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("checkout-review "+locale+" "+theme,async({page},testInfo)=>{
 const ar=locale==="ar";
 const quote={plan:"Fixture plan",merchant:"Fixture merchant",currency:"EGP",original:"100.00",discount:"10.00",tax:"5.00",total:"95.00",expiresAtUtc:"2026-12-10T16:00:00Z",status:"expired" as const};
 const invalidQuotes=[{...quote,total:"NaN"},{...quote,total:"96.00"},{...quote,discount:"101.00",tax:"5.00",total:"4.00"},{...quote,original:"9007199254740993.0001",discount:"0",tax:"0",total:"9007199254740993.0002"},{...quote,expiresAtUtc:"2026-02-30T16:00:00Z"},{...quote,expiresAtUtc:"2026-12-10T24:00:00Z"}];
 const nodes=[createElement(CheckoutReview,{locale,state:{kind:"ready",quote}}),...invalidQuotes.map(invalid=>createElement(CheckoutReview,{locale,state:{kind:"ready",quote:invalid}}))];
 const html=renderToStaticMarkup(createElement("main",{className:"u-content"},createElement("h1",{className:"u-h1"},ar?"اختبار المكوّن":"Component fixture"),...nodes));
 const css=readFileSync(resolve(process.cwd(),"src/styles/usayd-primitives.css"),"utf8");
 await page.setContent('<!doctype html><html lang="'+locale+'" dir="'+(ar?"rtl":"ltr")+'" data-theme="'+theme+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Component fixture</title><style>body{margin:0}'+css+'</style></head><body class="u-root">'+html+'</body></html>');
 for(const width of [320,390,768,1440]){
 await page.setViewportSize({width,height:900});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
 }
 await expect(page.getByText("EGP 95.00",{exact:true})).toBeVisible();
 await expect(page.getByText(ar?"انتهت صلاحية عرض السعر":"Quote expired")).toBeVisible();
 await expect(page.getByRole("button",{name:ar?"الدفع بأمان":"Pay securely"})).toBeDisabled();
 await expect(page.getByRole("alert")).toHaveCount(6);
 await expect(page.getByRole("alert")).toHaveText(Array(6).fill(ar?"تعذر تحميل عرض السعر":"Could not load quote"));
 await expect(page.getByText("EGP 96.00",{exact:true})).toHaveCount(0);
 await expect(page.getByText("EGP 9007199254740993.0002",{exact:true})).toHaveCount(0);
 await page.addScriptTag({content:axe.source});
 const result=await page.evaluate(async()=>await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
 expect(result.violations.map(v=>v.id)).toEqual([]);
 await testInfo.attach("checkout-review",{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
 });
}
