import {test,expect} from "@playwright/test";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {resolve,join} from "node:path";
import {createRequire} from "node:module";
import ts from "typescript";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import axe from "axe-core";
const dir=mkdtempSync(join(process.cwd(),".lesson-agenda-e2e-"));
const modulePath=join(dir,"component.cjs");
let ui:typeof import("../../src/components/journey/lesson-agenda");
try{
 const source=readFileSync(resolve(process.cwd(),"src/components/journey/lesson-agenda.tsx"),"utf8");
 writeFileSync(modulePath,ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText);
 ui=createRequire(modulePath)(modulePath) as typeof import("../../src/components/journey/lesson-agenda");
}finally{rmSync(dir,{recursive:true,force:true});}
const {LessonAgenda}=ui;
for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("lesson-agenda "+locale+" "+theme,async({page},testInfo)=>{
 const ar=locale==="ar";
 const entries=[{id:"two",title:"Second fixture",startsAtUtc:"2026-12-12T16:00:00Z",endsAtUtc:"2026-12-12T16:30:00Z",status:"upcoming" as const},{id:"one",title:"First fixture",startsAtUtc:"2026-12-10T16:00:00Z",endsAtUtc:"2026-12-10T16:30:00Z",status:"upcoming" as const}];
 const nodes=[createElement(LessonAgenda,{locale,state:{kind:"ready",entries,timezone:"Africa/Cairo"}}),createElement(LessonAgenda,{locale,state:{kind:"ready",entries,timezone:"Invalid/Zone"}}),createElement(LessonAgenda,{locale,state:{kind:"denied"}})];
 const html=renderToStaticMarkup(createElement("main",{className:"u-content"},createElement("h1",{className:"u-h1"},ar?"اختبار المكوّن":"Component fixture"),...nodes));
 const css=readFileSync(resolve(process.cwd(),"src/styles/usayd-primitives.css"),"utf8");
 await page.setContent('<!doctype html><html lang="'+locale+'" dir="'+(ar?"rtl":"ltr")+'" data-theme="'+theme+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Component fixture</title><style>body{margin:0}'+css+'</style></head><body class="u-root">'+html+'</body></html>');
 for(const width of [320,390,768,1440]){
 await page.setViewportSize({width,height:900});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
 }
 await expect(page.locator("ol li").first()).toContainText("First fixture");
 await expect(page.locator("ol li").last()).toContainText("Second fixture");
 await expect(page.getByRole("alert")).toHaveText(ar?"تعذر تحميل الحصص":"Could not load lessons");
 await expect(page.getByText("Africa/Cairo",{exact:true})).toBeVisible();
 await page.addScriptTag({content:axe.source});
 const result=await page.evaluate(async()=>await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
 expect(result.violations.map(v=>v.id)).toEqual([]);
 await testInfo.attach("lesson-agenda",{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
 });
}
