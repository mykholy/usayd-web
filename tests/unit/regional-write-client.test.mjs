import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const source=readFileSync(new URL("../../src/lib/api/read-client.ts",import.meta.url),"utf8");
const out=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {createReadClient,createRegionalPreferencesClient,ApiWriteError}=await import("data:text/javascript;base64,"+Buffer.from(out).toString("base64"));
const contract=JSON.parse(readFileSync(new URL("../../contracts/implemented-regional-write-v0.3.0.json",import.meta.url),"utf8"));
const origin="https://api.example.invalid";
const key="preferences-0001";
const prefs={locale:"en",country_selected:"EG",timezone_id:"Africa/Cairo"};
const json=(body,status=200,type="application/json")=>new Response(JSON.stringify(body),{status,headers:{"content-type":type}});
test("pinned PATCH only allows locale and timezone and requires idempotency",()=>{
 const op=contract.operations["/api/v1/me/preferences"].patch;
 assert.equal(contract.version,"0.3.0");
 assert.equal(contract.blob,"d3e0e4378a2e74a0708b539a22904c92407dee86");
 assert.equal(op.operationId,"patch__api_v1_me_preferences");
 const schema=op.requestBody.content["application/json"].schema;
 assert.deepEqual(Object.keys(schema.properties),["locale","timezone_id"]);
 assert.equal(schema.additionalProperties,false);
 assert.equal(schema.minProperties,1);
 assert.equal(op.parameters.find(p=>p.name==="Idempotency-Key").required,true);
});
test("read-only client stays read-only; PATCH sends exact allowlisted payload, key and no cookies",async()=>{
 const c=createRegionalPreferencesClient({origin,locale:"ar",fetcher:async(url,init)=>{
  assert.equal(url,origin+"/api/v1/me/preferences");
  assert.equal(init.method,"PATCH");assert.equal(init.credentials,"omit");assert.equal(init.cache,"no-store");assert.equal(init.redirect,"error");
  assert.equal(init.headers.Authorization,"Bearer synthetic");
  assert.equal(init.headers["Accept-Language"],"ar");
  assert.equal(init.headers["Content-Type"],"application/json");
  assert.equal(init.headers["Idempotency-Key"],key);
  assert.deepEqual(JSON.parse(init.body),{locale:"en"});
  return json({data:prefs});
 }});
 assert.equal(createReadClient({origin,locale:"en"}).update,undefined);
 assert.deepEqual(await c.update("synthetic",{locale:"en"},key),prefs);
});
test("reject unsupported/malformed requests before network",()=>{
 let calls=0;
 const c=createRegionalPreferencesClient({origin,locale:"en",fetcher:async()=>{calls++;return json({data:prefs});}});
 for(const body of [{},{locale:"fr"},{locale:null},{timezone_id:""},{timezone_id:"a".repeat(65)},{timezone_id:"bad zone"},{country_selected:"SA"},{locale:"en",user_id:99},{locale:"en",timezone_id:undefined},JSON.parse('{"locale":"en","__proto__":{}}'),Object.create({locale:"en"})]){
  assert.throws(()=>c.update("synthetic",body,key));
 }
 for(const k of ["short","x".repeat(129),"space key","bad\nkey"])assert.throws(()=>c.update("synthetic",{locale:"en"},k));
 assert.throws(()=>c.update("",{locale:"en"},key));
 assert.equal(calls,0);
});
test("same key and body can be explicitly retried; uncertain write never auto-retries",async()=>{
 const requests=[];
 const c=createRegionalPreferencesClient({origin,locale:"en",fetcher:async(_url,init)=>{
  requests.push([init.headers["Idempotency-Key"],init.body]);
  if(requests.length===1)throw new Error("private connection failure");
  return json({data:{...prefs,timezone_id:"Etc/GMT+2"}});
 }});
 await assert.rejects(c.update("synthetic",{timezone_id:"Etc/GMT+2"},key),e=>e instanceof ApiWriteError&&e.kind==="network"&&!e.message.includes("private"));
 assert.equal(requests.length,1);
 await c.update("synthetic",{timezone_id:"Etc/GMT+2"},key);
 assert.deepEqual(requests[0],requests[1]);
});
test("RFC7807 status/code sanitized, invalid successful response fails closed",async()=>{
 for(const status of [401,403,409,422,429,500]){
  const c=createRegionalPreferencesClient({origin,locale:"en",fetcher:async()=>json({code:"VALIDATION_FAILED",detail:"secret body"},status,"application/problem+json")});
  await assert.rejects(c.update("synthetic",{locale:"en"},key),e=>e instanceof ApiWriteError&&e.kind==="http"&&e.status===status&&e.code==="VALIDATION_FAILED"&&!JSON.stringify(e).includes("secret"));
 }
 for(const response of [json({data:{locale:"en"} }),json({data:prefs},201),json({data:prefs},200,"text/html")]){
  const c=createRegionalPreferencesClient({origin,locale:"en",fetcher:async()=>response});
  await assert.rejects(c.update("synthetic",{locale:"en"},key),e=>e.kind==="contract");
 }
});
test("write timeout remains distinct and no automatic retry",async()=>{
 let calls=0;
 const c=createRegionalPreferencesClient({origin,locale:"en",timeoutMs:5,fetcher:(_url,init)=>new Promise((_resolve,reject)=>{calls++;init.signal.addEventListener("abort",()=>reject(new Error("abort")));})});
 await assert.rejects(c.update("synthetic",{locale:"en"},key),e=>e.kind==="timeout");
 assert.equal(calls,1);
});
