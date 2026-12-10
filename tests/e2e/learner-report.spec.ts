import {test,expect} from "@playwright/test";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {resolve,join} from "node:path";
import {createRequire} from "node:module";
import ts from "typescript";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import axe from "axe-core";
const dir=mkdtempSync(join(process.cwd(),".learner-report-e2e-"));
const modulePath=join(dir,"component.cjs");
let ui:typeof import("../../src/components/journey/learner-report");
try{
 const source=readFileSync(resolve(process.cwd(),"src/components/journey/learner-report.tsx"),"utf8");
 writeFileSync(modulePath,ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText);
 ui=createRequire(modulePath)(modulePath) as typeof import("../../src/components/journey/learner-report");
}finally{rmSync(dir,{recursive:true,force:true});}
const {LearnerReport}=ui;
const nonPublishedStates = ["awaiting","loading","denied","offline","error","unavailable"] as const;
for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("learner report publication boundary "+locale+" "+theme,async({page},testInfo)=>{
 const ar=locale==="ar";
 const report={teacherNote:"Fixture teacher note",coverage:[{id:"one",label:"Fixture passage",rating:"Fixture rating"}],homework:[{id:"two",label:"Fixture homework"}]};
 const html=renderToStaticMarkup(createElement("main",{className:"u-content"},createElement("h1",{className:"u-h1"},ar?"اختبار التقرير":"Report fixture"),
  createElement("div",{id:"published"},createElement(LearnerReport,{locale,state:{kind:"published",report}})),
  ...nonPublishedStates.map(kind=>createElement("div",{id:kind,key:kind},createElement(LearnerReport,{locale,state:{kind}})))));
 const css=readFileSync(resolve(process.cwd(),"src/styles/usayd-primitives.css"),"utf8");
 const url="/learner-report-test-fixture";
 await page.route("**"+url,route=>route.fulfill({contentType:"text/html; charset=utf-8",
  body:'<!doctype html><html lang="'+locale+'" dir="'+(ar?"rtl":"ltr")+'" data-theme="'+theme+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Component fixture</title><style>body{margin:0}'+css+'</style></head><body class="u-root">'+html+'</body></html>'
 }));
 for(const width of [320,360,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  await page.goto(url);
  expect(await page.evaluate(()=>window.innerWidth)).toBe(width);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  if(width!==390&&width!==1440)continue;
  await page.addScriptTag({content:axe.source});
  const result=await page.evaluate(async()=>await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
  expect(result.violations.map(v=>v.id)).toEqual([]);
  await testInfo.attach("learner-report-"+width,{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
 }
 await expect(page.locator("#published")).toContainText("Fixture teacher note");
 await expect(page.locator("#published")).toContainText("Fixture homework");
 await expect(page.locator("#awaiting").getByRole("status")).toHaveText(ar?"التقرير قيد المراجعة الأكاديمية":"Report awaiting teacher approval");
 await expect(page.locator("#loading section")).toHaveAttribute("aria-busy","true");
 await expect(page.locator("#error").getByRole("alert")).toBeVisible();
 for(const kind of nonPublishedStates){
  const panel=page.locator("#"+kind);
  await expect(panel.getByRole(kind==="error"?"alert":"status")).toBeVisible();
  await expect(panel).not.toContainText(/Fixture (teacher note|passage|rating|homework)/);
 }
 });
}
