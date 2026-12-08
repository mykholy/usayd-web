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

test("all form controls share accessible label, hint and error wiring",()=>{
 for(const component of [ui.TextField,ui.SelectField,ui.TextAreaField]){
  const children=component===ui.SelectField?createElement("option",{value:"ar"},"Arabic"):undefined;
  const html=render(component,{id:"language",label:"Language",hint:"Choose a value",error:"Required",required:true,"aria-describedby":"external language-hint"},children);
  assert.match(html,/for="language"/);assert.match(html,/id="language"/);assert.match(html,/aria-invalid="true"/);assert.match(html,/aria-describedby="external language-hint language-error"/);assert.match(html,/id="language-error"/);assert.match(html,/role="alert"/);
 }
});
test("field preserves caller validation and explicit direction without an inline error",()=>{
 const html=render(ui.TextField,{id:"identifier",label:"Identifier",type:"email",dir:"rtl","aria-invalid":"grammar","aria-describedby":"external"});
 assert.match(html,/dir="rtl"/);assert.match(html,/aria-invalid="grammar"/);assert.match(html,/aria-describedby="external"/);assert.doesNotMatch(html,/role="alert"/);
});
test("native select and textarea retain caller attributes and defaults",()=>{
 const select=render(ui.SelectField,{id:"lang",label:"Language",defaultValue:"ar",disabled:true},createElement("option",{value:"ar"},"Arabic"));
 assert.match(select,/<select[^>]*disabled=""/);assert.match(select,/<option value="ar" selected="">Arabic/);
 const textarea=render(ui.TextAreaField,{id:"notes",label:"Notes",rows:4,defaultValue:"Example",readOnly:true});
 assert.match(textarea,/<textarea[^>]*rows="4"/);assert.match(textarea,/readOnly=""/i);assert.match(textarea,/>Example<\/textarea>/);
});
test("busy spinner is decorative and segmented controls retain caller class",()=>{
 assert.match(render(ui.Button,{busy:true},"Continue"),/class="u-btn-spinner" aria-hidden="true"/);
 assert.doesNotMatch(render(ui.Button,{},"Continue"),/u-btn-spinner/);
 assert.match(render(ui.SegmentedOption,{selected:true,className:"custom"},"View"),/class="on custom"/);
});

const radioOptions=[{value:"auto",title:"Auto",description:"Follow device"},{value:"light",title:"Light"},{value:"dark",title:"Dark",disabled:true}];
test("native radio cards use one group, explicit choice and localized error association",()=>{
 const html=render(ui.RadioCardGroup,{name:"appearance",label:"Appearance",options:radioOptions,required:true,hint:"Choose one",error:"Required"});
 assert.match(html,/<fieldset/);assert.match(html,/role="radiogroup"/);assert.match(html,/aria-required="true"/);assert.match(html,/role="alert"/);
 assert.equal((html.match(/type="radio"/g)||[]).length,3);assert.equal((html.match(/name="appearance"/g)||[]).length,3);assert.doesNotMatch(html,/checked=""/);
 assert.match(html,/Follow device/);assert.match(html,/aria-describedby=/);
});
test("radio card group honors only enabled explicit default values",()=>{
 for(const [value,count] of [["auto",1],["dark",0],["unknown",0]]){
  const html=render(ui.RadioCardGroup,{name:"appearance",label:"Appearance",options:radioOptions,defaultValue:value});
  assert.equal((html.match(/checked=""/g)||[]).length,count);
 }
 assert.doesNotMatch(render(ui.RadioCardGroup,{name:"appearance",label:"Appearance",options:radioOptions,defaultValue:"auto",disabled:true}),/checked=""/);
});
