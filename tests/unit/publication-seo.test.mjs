import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const src=readFileSync(new URL("../../src/lib/publication/seo.ts",import.meta.url),"utf8");
const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const ui=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
test("prelaunch metadata is localized and never indexable",()=>{
 for(const locale of ["ar","en"]){const m=ui.prelaunchMetadata(locale);assert.equal(m.robots.index,false);assert.equal(m.robots.follow,false);assert.equal(m.robots.googleBot.index,false);assert.equal(m.alternates,undefined);}
 assert.equal(ui.prelaunchMetadata("ar").title,"أكاديمية أُسَيْد");
 assert.equal(ui.prelaunchMetadata("en").title,"Usayd Academy");
});
test("canonical candidates cannot use external origins, private routes, query or fragments",()=>{
 assert.equal(ui.publicCanonicalCandidate("/"),"https://usaydacademy.com/");
 assert.equal(ui.publicCanonicalCandidate("/programs/tajweed"),"https://usaydacademy.com/programs/tajweed");
 for(const path of ["//evil.invalid","/admin","/app","/login","/programs/../admin","/programs/x?foo=bar","/pricing#pay","https://evil.invalid","/programs/%2e%2e","/programs/x/y"])assert.throws(()=>ui.publicCanonicalCandidate(path));
});
test("closed publication never exposes sitemap entries or crawler access",()=>{
 assert.equal(ui.publicationOpen,false);
 assert.deepEqual(ui.publicationRobots(),{rules:{userAgent:"*",disallow:"/"}});
 assert.deepEqual(ui.publicationSitemap(),[]);
});

test("route titles and descriptions preserve closed publication policy",()=>{
 for(const locale of ["ar","en"]){
  const base=ui.prelaunchMetadata(locale);
  const m=ui.prelaunchMetadata(locale,{title:"Editorial page",description:"Editorial copy."});
  assert.equal(m.title,"Editorial page | "+base.title);
  assert.equal(m.description,"Editorial copy. "+base.description);
  assert.deepEqual(m.robots,base.robots);
  assert.equal(m.alternates,undefined);
 }
});
