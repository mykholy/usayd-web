import {expect,test} from "@playwright/test";
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {join,resolve} from "node:path";
import axe from "axe-core";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import ts from "typescript";
import type {BookingTimeState} from "../../src/components/journey/booking-time-selection";

const dir=mkdtempSync(join(process.cwd(),".booking-time-e2e-"));
let ui:typeof import("../../src/components/journey/booking-time-selection");
try{
  for(const [source,output] of [["booking-slot-model.ts","booking-slot-model.js"],["booking-time-selection.tsx","ui.cjs"]]){
    const text=readFileSync(resolve(process.cwd(),"src/components/journey",source),"utf8");
    writeFileSync(join(dir,output),ts.transpileModule(text,{compilerOptions:{
      module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,
    }}).outputText);
  }
  const target=join(dir,"ui.cjs");
  ui=createRequire(target)(target) as typeof ui;
}finally{rmSync(dir,{recursive:true,force:true});}

const {BookingTimeSelection}=ui;
const css=readFileSync(resolve(process.cwd(),"src/styles/usayd-primitives.css"),"utf8");
const url="/booking-time-test-fixture";
const widths=[320,360,390,768,1024,1440];
const valid:BookingTimeState={
  kind:"ready",zones:{learnerZone:"America/New_York",teacherZone:"Africa/Cairo"},slots:[
    {id:"first-fixture-slot",startsAtUtc:"2026-11-01T05:10:00Z",endsAtUtc:"2026-11-01T05:40:00Z"},
    {id:"second-fixture-slot",startsAtUtc:"2026-11-01T06:10:00Z",endsAtUtc:"2026-11-01T06:40:00Z"},
  ],
};

function fixture(locale:"ar"|"en", theme:"light"|"dark", state:BookingTimeState){
  const markup=renderToStaticMarkup(createElement("main",{className:"u-content"},createElement(BookingTimeSelection,{locale,state})));
  const dir=locale==="ar"?"rtl":"ltr";
  return '<!doctype html><html lang="'+locale+'" dir="'+dir+'" data-theme="'+theme+
    '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>Booking time test fixture</title><style>body{margin:0}'+css+'</style></head><body class="u-root">'+markup+'</body></html>';
}

for(const locale of ["ar","en"] as const)for(const theme of ["light","dark"] as const){
  test("booking selection stays non-mutating and accessible "+locale+" "+theme,async({page},testInfo)=>{
    await page.route("**"+url,route=>route.fulfill({contentType:"text/html; charset=utf-8",body:fixture(locale,theme,valid)}));
    for(const width of widths){
      await page.setViewportSize({width,height:900});
      await page.goto(url);
      expect(await page.evaluate(()=>window.innerWidth)).toBe(width);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
      if(width!==390&&width!==1440)continue;
      await page.addScriptTag({content:axe.source});
      const a11y=await page.evaluate(async()=>(window as unknown as {axe:{run:()=>Promise<{violations:{id:string}[]}>}}).axe.run());
      expect(a11y.violations.map(v=>v.id)).toEqual([]);
      await testInfo.attach("booking-time-"+width,{body:await page.screenshot({fullPage:true,animations:"disabled"}),contentType:"image/png"});
    }
    const radios=page.getByRole("radio");
    await expect(radios).toHaveCount(2);
    await expect(radios.first()).not.toBeChecked();
    await radios.first().focus();
    await page.keyboard.press("Space");
    await expect(radios.first()).toBeChecked();
    await page.keyboard.press("ArrowDown");
    await expect(radios.nth(1)).toBeChecked();
    await expect(radios.first()).not.toBeChecked();
    await expect(page.getByRole("button")).toHaveCount(0);
    await expect(page.locator("form")).toHaveCount(0);
    await expect(page.getByRole("heading",{level:1})).toHaveCount(1);
  });
}

test("non-ready states and a malformed or empty projection never render slot controls",async({page})=>{
  const states:BookingTimeState[]=[
    ...(["loading","empty","error","conflict","denied","offline","unavailable"] as const).map(kind=>({kind})),
    {...valid,slots:[]},
    {...valid,zones:{...valid.zones,teacherZone:"Mars/Olympus"}},
  ];
  let current:BookingTimeState=states[0];
  await page.route("**"+url,route=>route.fulfill({contentType:"text/html; charset=utf-8",body:fixture("en","light",current)}));
  for(const state of states){
    current=state;
    await page.goto(url);
    await expect(page.getByRole("radio")).toHaveCount(0);
    await expect(page.getByRole("button")).toHaveCount(0);
    await expect(page.getByText("first-fixture-slot")).toHaveCount(0);
    if(state.kind==="loading")await expect(page.locator("section")).toHaveAttribute("aria-busy","true");
    if(state.kind==="conflict"||state.kind==="error"||(state.kind==="ready"&&state.slots.length)){
      await expect(page.getByRole("alert")).toBeVisible();
    }else{
      await expect(page.getByRole("status")).toBeVisible();
    }
  }
});
