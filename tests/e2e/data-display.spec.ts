import {test,expect} from "@playwright/test";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {resolve,join} from "node:path";
import {createRequire} from "node:module";
import ts from "typescript";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import axe from "axe-core";
// Playwright transforms JSX imports into component references. Compile the actual
// source outside its transformer, then render the real React elements.
const dir=mkdtempSync(join(process.cwd(),".data-display-e2e-"));
const modulePath=join(dir,"data-display.cjs");
let ui:typeof import("../../src/components/ui/data-display");
try{
 const source=readFileSync(resolve(process.cwd(),"src/components/ui/data-display.tsx"),"utf8");
 writeFileSync(modulePath,ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText);
 ui=createRequire(modulePath)(modulePath) as typeof import("../../src/components/ui/data-display");
}finally{rmSync(dir,{recursive:true,force:true});}
const {DataTable,Pagination,CategoricalFilter,BarChart}=ui;

for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("data display fixture "+locale+" "+theme,async({page})=>{
  const ar=locale==="ar";
  const rows=[{id:"one",name:ar?"عنصر تجريبي":"Fixture item",count:12}];
  const columns=[{key:"name",label:ar?"الاسم":"Name",render:(r:typeof rows[number])=>r.name},{key:"count",label:ar?"العدد":"Count",numeric:true,render:(r:typeof rows[number])=>r.count}];
  const html=renderToStaticMarkup(createElement("main",null,
   createElement("h1",{className:"u-h1"},ar?"السجلات":"Records"),
   createElement(DataTable<typeof rows[number]>,{caption:ar?"السجلات":"Records",columns,state:{kind:"ready",rows},rowKey:r=>r.id,locale}),
   createElement(Pagination,{path:"/list",page:1,totalPages:2,locale}),
   createElement(CategoricalFilter,{path:"/list",name:"status",label:ar?"الحالة":"Status",options:[{value:"active",label:ar?"نشط":"Active"}],locale}),
   createElement(BarChart,{title:ar?"الأعداد":"Counts",points:[{key:"one",label:ar?"عنصر":"Item",value:12}],locale})
  ));
  const css=["src/styles/usayd-primitives.css","src/styles/data-display.css"].map(p=>readFileSync(resolve(process.cwd(),p),"utf8")).join("\n");
  await page.route("**/data-display-test-fixture",route=>route.fulfill({contentType:"text/html; charset=utf-8",body:'<!doctype html><html lang="'+locale+'" dir="'+(ar?"rtl":"ltr")+'" data-theme="'+theme+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fixture</title><style>'+css+'</style></head><body class="u-root">'+html+'</body></html>'}));
  await page.goto("/data-display-test-fixture");
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByRole("columnheader").first()).toBeAttached();
  await expect(page.getByRole("cell").first()).toBeVisible();
  const mobile=(page.viewportSize()?.width??0)<=760;
  expect(await page.evaluate(()=>matchMedia("(max-width:760px)").matches)).toBe(mobile);
  expect(await page.locator("td").first().evaluate(el=>getComputedStyle(el).display)).toBe(mobile?"flex":"table-cell");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await expect(page.getByRole("button",{name:ar?"السابق":"Previous"})).toBeDisabled();
  await expect(page.getByRole("link",{name:ar?"التالي":"Next"})).toHaveAttribute("href","/list?page=2");
  await page.addScriptTag({content:axe.source});
  const result=await page.evaluate(async()=>await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
  expect(result.violations.map(v=>v.id)).toEqual([]);
 });
}
