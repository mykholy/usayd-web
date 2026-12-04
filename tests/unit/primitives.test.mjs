import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import ts from "typescript";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
const dir=mkdtempSync(join(process.cwd(),".primitive-test-"));
let ui;
try{
 const code=readFileSync(new URL("../../src/components/ui/primitives.tsx",import.meta.url),"utf8");
 const out=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
 const path=join(dir,"primitives.mjs");writeFileSync(path,out);ui=await import(pathToFileURL(path).href);
}finally{rmSync(dir,{recursive:true,force:true})}
const render=(component,props,children)=>renderToStaticMarkup(createElement(component,props,children));
test("busy button is disabled and never defaults to submit",()=>{
 const html=render(ui.Button,{busy:true},"Continue");
 assert.match(html,/type="button"/);assert.match(html,/disabled=""/);assert.match(html,/aria-busy="true"/);
});
test("field error links label and message, email is LTR",()=>{
 const html=render(ui.TextField,{id:"email",label:"Email",type:"email",error:"Invalid"});
 assert.match(html,/for="email"/);assert.match(html,/dir="ltr"/);assert.match(html,/aria-invalid="true"/);assert.match(html,/aria-describedby="email-error"/);assert.match(html,/role="alert"/);
});
test("optional checkbox is not checked by default",()=>assert.doesNotMatch(render(ui.Checkbox,{label:"Optional",id:"opt"}),/checked=""/));
test("semantic alerts and selected state",()=>{
 assert.match(render(ui.Alert,{tone:"err",title:"Error",icon:"!"}),/role="alert"/);
 assert.match(render(ui.SegmentedOption,{selected:true},"View"),/aria-pressed="true"/);
});
