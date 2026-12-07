import test from "node:test";
import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import ts from "typescript";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
const dir=mkdtempSync(join(process.cwd(),".data-display-test-"));
let ui;
try{
 const code=readFileSync(new URL("../../src/components/ui/data-display.tsx",import.meta.url),"utf8");
 const out=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
 const path=join(dir,"data-display.mjs");writeFileSync(path,out);ui=await import(pathToFileURL(path).href);
}finally{rmSync(dir,{recursive:true,force:true})}
const render=(component,props)=>renderToStaticMarkup(createElement(component,props));
const columns=[{key:"name",label:"Name",render:r=>r.name},{key:"count",label:"Count",numeric:true,render:r=>r.count}];
const props={caption:"Records",columns,rowKey:r=>r.id,locale:"en"};
test("semantic table, mobile labels, isolated numbers and escaped cell content",()=>{
 const html=render(ui.DataTable,{...props,state:{kind:"ready",rows:[{id:"one",name:"<script>",count:12}]}});
 assert.match(html,/<caption>Records/);assert.match(html,/scope="col"/);assert.match(html,/data-label="Count"/);assert.match(html,/<bdi>12/);assert.doesNotMatch(html,/<script>/);
});
test("loading, empty, forbidden and error never render rows",()=>{
 for(const kind of ["loading","empty","forbidden","error"]){
  const html=render(ui.DataTable,{...props,state:{kind,rows:[{id:"private",name:"Private value"}]}});
  assert.doesNotMatch(html,/Private value|<table/);
  if(kind==="loading")assert.match(html,/aria-busy="true"/);
  if(kind==="error")assert.match(html,/role="alert"/);
 }
 assert.match(render(ui.DataTable,{...props,state:{kind:"ready",rows:[]}}),/No results/);
});
test("pagination respects boundaries and preserves categorical filters",()=>{
 assert.equal(ui.pageHref("/admin/students",2,{status:"active"}),"/admin/students?status=active&page=2");
 const html=render(ui.Pagination,{path:"/admin/students",page:1,totalPages:2,filters:{status:"active"},locale:"en"});
 assert.match(html,/disabled=""/);assert.match(html,/page=2/);assert.match(html,/aria-current="page"/);
 assert.throws(()=>render(ui.Pagination,{path:"/admin/students",page:3,totalPages:2,locale:"en"}));
 for(const path of ["//remote.invalid","https://remote.invalid","/\\evil","/foo?secret=x"])assert.throws(()=>ui.pageHref(path,1));
 assert.throws(()=>ui.pageHref("/list",0));
 assert.throws(()=>ui.pageHref("/list",1,{page:"4"}));
 assert.throws(()=>ui.pageHref("/list",1,{status:"x y"}));
});
test("filter uses native GET and rejects unknown option",()=>{
 const p={path:"/list",name:"status",label:"Status",options:[{value:"active",label:"Active"}],locale:"en"};
 const html=render(ui.CategoricalFilter,{...p,selected:"active"});
 assert.match(html,/method="get"/);assert.match(html,/name="status"/);assert.match(html,/selected=""/);
 assert.match(render(ui.CategoricalFilter,{...p,selected:""}),/<option value="" selected="">All<\/option>/);
 assert.equal(ui.pageHref("/list",2,{status:"",level:"beginner"}),"/list?level=beginner&page=2");
 assert.throws(()=>ui.pageHref("/list",2,{page:""}));
 assert.throws(()=>render(ui.CategoricalFilter,{...p,options:[{value:"",label:"Duplicate All"}]}));
 assert.throws(()=>render(ui.CategoricalFilter,{...p,name:"page",options:[]}));
 assert.throws(()=>render(ui.CategoricalFilter,{...p,selected:"unknown"}));
});
test("chart has accessible text equivalents, zero and invalid boundaries",()=>{
 const html=render(ui.BarChart,{title:"Counts",points:[{key:"zero",label:"Zero",value:0},{key:"two",label:"Two",value:2}],locale:"en"});
 assert.match(html,/aria-hidden="true"/);assert.match(html,/Zero: <bdi>0/);assert.match(html,/Two: <bdi>2/);
 for(const value of [-1,NaN,Infinity])assert.throws(()=>render(ui.BarChart,{title:"Counts",points:[{key:"bad",label:"Bad",value}],locale:"en"}));
 assert.match(render(ui.BarChart,{title:"Counts",points:[],locale:"ar"}),/لا توجد نتائج/);
});
