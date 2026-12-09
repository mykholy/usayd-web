import {test,expect} from "@playwright/test";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {resolve,join} from "node:path";
import {createRequire} from "node:module";
import ts from "typescript";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import axe from "axe-core";
const dir=mkdtempSync(join(process.cwd(),".lesson-report-fields-e2e-"));
const modulePath=join(dir,"component.cjs");
let ui:typeof import("../../src/components/journey/lesson-report-fields");
try{
 const source=readFileSync(resolve(process.cwd(),"src/components/journey/lesson-report-fields.tsx"),"utf8");
 writeFileSync(modulePath,ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText);
 ui=createRequire(modulePath)(modulePath) as typeof import("../../src/components/journey/lesson-report-fields");
}finally{rmSync(dir,{recursive:true,force:true});}
const {LessonReportFields}=ui;
for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("lesson-report-fields component "+locale+" "+theme,async({page},testInfo)=>{
 const ar=locale==="ar";
 const options=[{value:"fixture",label:ar?"اختيار تجريبي":"Fixture option"}];
 const nodes=[createElement("form",null,createElement(LessonReportFields,{locale,attendanceOptions:options,ratingOptions:options,passages:[{id:"fixture-1",label:ar?"مقطع تجريبي":"Fixture passage"}],editable:true}))];
 const html=renderToStaticMarkup(createElement("main",{className:"u-content"},createElement("h1",{className:"u-h1"},ar?"اختبار المكوّن":"Component fixture"),...nodes));
 const css=readFileSync(resolve(process.cwd(),"src/styles/usayd-primitives.css"),"utf8");
 await page.setContent('<!doctype html><html lang="'+locale+'" dir="'+(ar?"rtl":"ltr")+'" data-theme="'+theme+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Component fixture</title><style>body{margin:0}'+css+'</style></head><body class="u-root">'+html+'</body></html>');
 for(const width of [320,390,768,1440]){
 await page.setViewportSize({width,height:900});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
 }
 const form=page.locator("form");
 expect(await form.evaluate(f=>(f as HTMLFormElement).checkValidity())).toBe(false);
 await page.getByLabel(ar?"حالة الحضور":"Attendance outcome").selectOption("fixture");
 await page.getByLabel(ar?"ملاحظة للمتعلم":"Note to learner").fill("Fixture note");
 await page.getByLabel(ar?"واجب الحصة القادمة":"Tasks until next lesson").fill("Fixture task");
 await expect(page.getByRole("button",{name:ar?"نشر التقرير":"Publish report"})).toBeDisabled();
 await expect(page.getByRole("button",{name:ar?"حفظ المسودة":"Save draft"})).toBeDisabled();
 await page.addScriptTag({content:axe.source});
 const result=await page.evaluate(async()=>await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
 expect(result.violations.map(v=>v.id)).toEqual([]);
 await testInfo.attach("lesson-report-fields",{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
 });
}
