import {test,expect} from "@playwright/test";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import axe from "axe-core";
import {DataTable,Pagination,CategoricalFilter,BarChart} from "../../src/components/ui/data-display";

for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
 test("data display fixture "+locale+" "+theme,async({page})=>{
  const ar=locale==="ar";
  const rows=[{id:"one",name:ar?"عنصر تجريبي":"Fixture item",count:12}];
  const columns=[{key:"name",label:ar?"الاسم":"Name",render:(r:typeof rows[number])=>r.name},{key:"count",label:ar?"العدد":"Count",numeric:true,render:(r:typeof rows[number])=>r.count}];
  const html=renderToStaticMarkup(createElement("main",null,
   createElement(DataTable<typeof rows[number]>,{caption:ar?"السجلات":"Records",columns,state:{kind:"ready",rows},rowKey:r=>r.id,locale}),
   createElement(Pagination,{path:"/list",page:1,totalPages:2,locale}),
   createElement(CategoricalFilter,{path:"/list",name:"status",label:ar?"الحالة":"Status",options:[{value:"active",label:ar?"نشط":"Active"}],locale}),
   createElement(BarChart,{title:ar?"الأعداد":"Counts",points:[{key:"one",label:ar?"عنصر":"Item",value:12}],locale})
  ));
  const css=["src/styles/usayd-primitives.css","src/styles/data-display.css"].map(p=>readFileSync(resolve(process.cwd(),p),"utf8")).join("\n");
  await page.setContent('<!doctype html><html lang="'+locale+'" dir="'+(ar?"rtl":"ltr")+'" data-theme="'+theme+'"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fixture</title><style>'+css+'</style></head><body class="u-root">'+html+'</body></html>');
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByRole("columnheader").first()).toBeAttached();
  await expect(page.getByRole("cell").first()).toBeVisible();
  const mobile=(page.viewportSize()?.width??0)<=760;
  expect(await page.locator("td").first().evaluate(el=>getComputedStyle(el).display)).toBe(mobile?"flex":"table-cell");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await expect(page.getByRole("button",{name:ar?"السابق":"Previous"})).toBeDisabled();
  await expect(page.getByRole("link",{name:ar?"التالي":"Next"})).toHaveAttribute("href","/list?page=2");
  await page.addScriptTag({content:axe.source});
  const result=await page.evaluate(async()=>await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
  expect(result.violations.map(v=>v.id)).toEqual([]);
 });
}
