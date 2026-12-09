import {test,expect} from "@playwright/test";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {resolve,join} from "node:path";
import {createRequire} from "node:module";
import ts from "typescript";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import axe from "axe-core";
const dir=mkdtempSync(join(process.cwd(),".subscription-summary-e2e-"));
const modulePath=join(dir,"component.cjs");
let ui:typeof import("../../src/components/journey/subscription-summary");
try{
 const source=readFileSync(resolve(process.cwd(),"src/components/journey/subscription-summary.tsx"),"utf8");
 writeFileSync(modulePath,ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText);
 ui=createRequire(modulePath)(modulePath) as typeof import("../../src/components/journey/subscription-summary");
}finally{rmSync(dir,{recursive:true,force:true});}
const {SubscriptionSummary}=ui;
for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("subscription-summary component "+locale+" "+theme,async({page},testInfo)=>{
 const ar=locale==="ar";
 const ready={kind:"ready" as const,summary:{planName:ar?"باقة تجريبية":"Fixture plan",status:"pending_payment" as const,creditsRemaining:5,creditsTotal:8}};
 const nodes=[createElement(SubscriptionSummary,{locale,state:ready}),createElement(SubscriptionSummary,{locale,state:{kind:"denied"}}),createElement(SubscriptionSummary,{locale,state:{kind:"ready",summary:{...ready.summary,creditsRemaining:9}}})];
 const html=renderToStaticMarkup(createElement("main",{className:"u-content"},createElement("h1",{className:"u-h1"},ar?"اختبار المكوّن":"Component fixture"),...nodes));
 const css=readFileSync(resolve(process.cwd(),"src/styles/usayd-primitives.css"),"utf8");
 await page.setContent('<!doctype html><html lang="'+locale+'" dir="'+(ar?"rtl":"ltr")+'" data-theme="'+theme+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Component fixture</title><style>body{margin:0}'+css+'</style></head><body class="u-root">'+html+'</body></html>');
 for(const width of [320,390,768,1440]){
 await page.setViewportSize({width,height:900});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
 }
 await expect(page.getByText(ar?"بانتظار تأكيد الدفع":"Awaiting payment confirmation",{exact:true})).toBeVisible();
 await expect(page.getByRole("progressbar")).toHaveCount(1);
 await expect(page.getByRole("progressbar")).toHaveAttribute("value","5");
 await expect(page.getByText(ar?"لا يمكنك عرض هذه البيانات":"You cannot view this information")).toBeVisible();
 await expect(page.getByRole("alert")).toHaveText(ar?"تعذر تحميل الاشتراك":"Could not load subscription");
 await page.addScriptTag({content:axe.source});
 const result=await page.evaluate(async()=>await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
 expect(result.violations.map(v=>v.id)).toEqual([]);
 await testInfo.attach("subscription-summary",{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
 });
}
