import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import {readFileSync} from "node:fs";

const code = readFileSync(new URL("../../src/lib/forms/problem-errors.ts", import.meta.url), "utf8");
const out = ts.transpileModule(code, {compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {mapFormProblem} = await import("data:text/javascript;base64," + Buffer.from(out).toString("base64"));
const media = "application/problem+json; charset=utf-8";
const problem = {type:"urn:validation",title:"Validation",detail:"private@example.invalid",instance:"/api/v1/me/preferences",status:422,code:"VALIDATION_FAILED"};
test("maps both Laravel aliases, only allowlisted fields, in selected locale", () => {
  const r = mapFormProblem(422, media, {...problem,errors:{locale:["raw PII"],country_selected:["raw"],unexpected:["raw"]},invalidParams:{timezone_id:["raw"]}},["locale","timezone_id"],"ar");
  assert.equal(r.kind,"validation");
  assert.deepEqual({...r.fieldErrors},{locale:"القيمة المدخلة غير صحيحة.",timezone_id:"القيمة المدخلة غير صحيحة."});
  assert.equal(r.hasUnmappedErrors,true);
  assert.doesNotMatch(JSON.stringify(r),/private@example|raw|country_selected|unexpected"/);
});
test("duplicate aliases and empty malformed errors are handled without copying server text", () => {
  const r = mapFormProblem(422,media,{...problem,errors:{locale:["a"]},invalidParams:{locale:["b"],timezone_id:[]}},["locale","timezone_id"],"en");
  assert.deepEqual({...r.fieldErrors},{locale:"Enter a valid value."});
  assert.equal(r.hasUnmappedErrors,true);
});
test("prototype keys and mismatched status or media fail closed", () => {
  const malicious=JSON.parse('{"__proto__":["bad"],"constructor":["bad"]}');
  const cases = [
    [media,{...problem,errors:malicious}],
    ["text/html",{...problem,errors:{locale:["bad"]}}],
    [media,{...problem,status:401,errors:{locale:["bad"]}}],
    [media,null],
  ];
  for(const [type,body] of cases){
    const r=mapFormProblem(422,type,body,["locale","__proto__","constructor"],"en");
    assert.deepEqual({...r.fieldErrors},{});
    assert.equal(r.hasUnmappedErrors,true);
    assert.equal(Object.getPrototypeOf(r.fieldErrors),null);
  }
});
test("HTTP status controls form state, including 401/403/404/409/429/5xx",()=>{
  for(const [status,kind] of [[401,"unauthenticated"],[403,"forbidden"],[404,"notFound"],[409,"conflict"],[429,"rateLimited"],[500,"unavailable"],[503,"unavailable"],[400,"unexpected"]]){
    const r=mapFormProblem(status,media,{...problem,errors:{locale:["raw"]}},["locale"],"en");
    assert.equal(r.kind,kind);assert.deepEqual({...r.fieldErrors},{});
    assert.doesNotMatch(JSON.stringify(r),/private@example|raw/);
  }
});
