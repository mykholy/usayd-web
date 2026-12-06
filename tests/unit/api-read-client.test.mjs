import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const code=readFileSync(new URL("../../src/lib/api/read-client.ts",import.meta.url),"utf8");
const out=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {createReadClient,ApiReadError}=await import("data:text/javascript;base64,"+Buffer.from(out).toString("base64"));
const contract=JSON.parse(readFileSync(new URL("../../contracts/implemented-read-v0.3.0.json",import.meta.url),"utf8"));
const json=(data,status=200,type="application/json")=>new Response(JSON.stringify(data),{status,headers:{"content-type":type}});
const origin="https://api.example.invalid";
test("pinned implemented contract includes only three read operations",()=>{
 assert.equal(contract.version,"0.3.0");
 assert.equal(contract.blob,"d3e0e4378a2e74a0708b539a22904c92407dee86");
 assert.deepEqual(Object.keys(contract.operations),["/api/v1/me","/api/v1/me/preferences","/api/v1/public/timezones"]);
 assert.equal(contract.operations["/api/v1/me"].get.operationId,"me");
});
test("own account read uses bearer, no cookies, no cache or redirects",async()=>{
 const c=createReadClient({origin,locale:"ar",fetcher:async(url,init)=>{
   assert.equal(url,origin+"/api/v1/me/preferences");assert.equal(init.headers.Authorization,"Bearer synthetic");assert.equal(init.headers["Accept-Language"],"ar");assert.equal(init.cache,"no-store");assert.equal(init.redirect,"error");assert.equal(init.credentials,"omit");assert.equal(init.method,"GET");
   return json({data:{locale:"ar",country_selected:"EG",timezone_id:"Africa/Cairo"}});
 }});
 assert.deepEqual(await c.preferences("synthetic"),{locale:"ar",country_selected:"EG",timezone_id:"Africa/Cairo"});
 assert.throws(()=>c.profile(""),/Authentication required/);
});
test("public search encoded and does not send token",async()=>{
 const c=createReadClient({origin,locale:"en",fetcher:async(url,init)=>{
   assert.equal(new URL(url).searchParams.get("search"),"Cairo & test");assert.equal(new URL(url).searchParams.get("country"),"EG");assert.equal(init.headers.Authorization,undefined);
   return json({data:[{id:"Africa/Cairo",city_label_en:"Cairo",utc_offset_now:"+02:00"}]});
 }});
 assert.equal((await c.timezones({search:"Cairo & test",country:"EG"}))[0].id,"Africa/Cairo");
 assert.throws(()=>c.timezones({country:"egypt"}));assert.throws(()=>c.timezones({search:"a".repeat(101)}));
});
test("401 sanitized, malformed success fails closed",async()=>{
 const c=createReadClient({origin,locale:"en",fetcher:async()=>json({code:"UNAUTHENTICATED",detail:"private diagnostics"},401,"application/problem+json")});
 await assert.rejects(c.profile("synthetic"),e=>e instanceof ApiReadError&&e.status===401&&e.code==="UNAUTHENTICATED"&&!e.message.includes("private"));
 const bad=createReadClient({origin,locale:"en",fetcher:async()=>json({data:{id:"missing required fields"}})});
 await assert.rejects(bad.profile("synthetic"),e=>e.kind==="contract");
 const html=createReadClient({origin,locale:"en",fetcher:async()=>new Response("<html>")});
 await assert.rejects(html.profile("synthetic"),e=>e.kind==="contract");
});
test("network and timeout are distinct; reject insecure or credentialed origins",async()=>{
 assert.throws(()=>createReadClient({origin:"http://example.org",locale:"en"}));assert.throws(()=>createReadClient({origin:"https://user:pass@example.org",locale:"en"}));
 const net=createReadClient({origin,locale:"en",fetcher:async()=>{throw new Error("private");}});
 await assert.rejects(net.timezones(),e=>e.kind==="network");
 const slow=createReadClient({origin,locale:"en",timeoutMs:5,fetcher:(_url,init)=>new Promise((_resolve,reject)=>init.signal.addEventListener("abort",()=>reject(new Error("abort"))))});
 await assert.rejects(slow.timezones(),e=>e.kind==="timeout");
});
