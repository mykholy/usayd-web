import {test,expect} from "@playwright/test";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {resolve,join} from "node:path";
import {createRequire} from "node:module";
import ts from "typescript";
import axe from "axe-core";
// Compile the real component with React's JSX runtime, not Playwright's fixture transformer.
const dir=mkdtempSync(join(process.cwd(),".radio-cards-e2e-"));
const modulePath=join(dir,"primitives.cjs");
let ui:typeof import("../../src/components/ui/primitives");
try{
 const source=readFileSync(resolve(process.cwd(),"src/components/ui/primitives.tsx"),"utf8");
 writeFileSync(modulePath,ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText);
 ui=createRequire(modulePath)(modulePath) as typeof import("../../src/components/ui/primitives");
}finally{rmSync(dir,{recursive:true,force:true});}
const {RadioCardGroup}=ui;

for(const locale of ["ar","en"] as const) for(const theme of ["light","dark"] as const) {
 test(`native radio cards ${locale} ${theme}`,async({page})=>{
  const ar=locale==="ar";
  const labels=ar?["تلقائي","فاتح","داكن"]:["Auto","Light","Dark"];
  const options=[{value:"auto",title:labels[0],description:ar?"حسب الجهاز":"Follow device"},{value:"light",title:labels[1]},{value:"dark",title:labels[2],disabled:true}];
  const markup=renderToStaticMarkup(createElement(RadioCardGroup,{name:"appearance",label:ar?"المظهر":"Appearance",options,required:true}));
  const css=readFileSync(resolve(process.cwd(),"src/styles/usayd-primitives.css"),"utf8");
  await page.setContent(`<!doctype html><html lang="${locale}" dir="${ar?"rtl":"ltr"}" data-theme="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Radio cards fixture</title><style>${css}</style></head><body class="u-root"><main><h1 class="u-h1">${ar?"إعدادات العرض":"Display preferences"}</h1><form>${markup}</form></main></body></html>`);
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
   for(const card of await page.locator(".u-radio-card").all()){
    const bounds=await card.boundingBox();expect(bounds?.height??0).toBeGreaterThanOrEqual(44);
   }
  }
  const first=page.getByRole("radio",{name:labels[0],exact:true}),second=page.getByRole("radio",{name:labels[1],exact:true}),disabled=page.getByRole("radio",{name:labels[2],exact:true});
  await expect(first).not.toBeChecked();await expect(disabled).toBeDisabled();
  expect(await page.locator("form").evaluate((form:HTMLFormElement)=>form.checkValidity())).toBe(false);
  await first.focus();await page.keyboard.press("Space");await expect(first).toBeChecked();
  await page.keyboard.press("ArrowDown");await expect(second).toBeChecked();await expect(second).toBeFocused();
  expect(await page.locator("form").evaluate((form:HTMLFormElement)=>new FormData(form).get("appearance"))).toBe("light");
  await expect(page.locator(".u-radio-card").nth(1)).toHaveCSS("outline-style","solid");
  await page.addScriptTag({content:axe.source});
  const violations=await page.evaluate(async()=> (await (window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run()).violations.map(v=>v.id));
  expect(violations).toEqual([]);
 });
}
