import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import {readFileSync} from "node:fs";
const code=readFileSync(new URL("../../src/lib/forms/validation.ts",import.meta.url),"utf8");
const out=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {requiredText,oneOf,requiredConsent,validateForm}=await import("data:text/javascript;base64,"+Buffer.from(out).toString("base64"));
const form=(data)=>{const f=new FormData; for(const [k,v] of data) f.append(k,v);return f;};
test("regional locale uses an allowlist, independent of timezone and ignores extra fields",()=>{
 const schema={locale:oneOf(["ar","en"]),timezone_id:requiredText({max:64})};
 const r=validateForm(schema,form([["locale","en"],["timezone_id","Africa/Cairo"],["country_selected","SA"],["user_id","2"]]),"en");
 assert.equal(r.ok,true);assert.deepEqual({...r.values},{locale:"en",timezone_id:"Africa/Cairo"});
});
test("missing, repeated, invalid choice and boundary errors are localized",()=>{
 const schema={locale:oneOf(["ar","en"]),name:requiredText({min:2,max:50}),terms:requiredConsent};
 const bad=validateForm(schema,form([["locale","fr"],["name","a"],["name","b"]]),"ar");
 assert.equal(bad.ok,false);assert.equal(bad.errors.locale,"هذا الخيار غير متاح.");assert.equal(bad.errors.name,"القيمة المدخلة غير صحيحة.");assert.equal(bad.errors.terms,"هذا الحقل مطلوب.");
 assert.equal(validateForm(schema,form([["locale","en"],["name","x".repeat(50)],["terms","on"]]),"en").ok,true);
 assert.equal(validateForm(schema,form([["locale","en"],["name","x".repeat(51)],["terms","on"]]),"en").ok,false);
});
test("password-like text is not trimmed and file values are rejected",()=>{
 const schema={password:requiredText({min:8,max:128,trim:false})};
 const good=validateForm(schema,form([["password"," pass123 "]]),"en");
 assert.equal(good.ok,true);assert.equal(good.values.password," pass123 ");
 assert.equal(validateForm(schema,form([["password",new Blob(["abc"]),"file.txt"]].map(([k,v])=>[k,v])),"en").ok,false);
});
