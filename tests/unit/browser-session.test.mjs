import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const source=readFileSync(new URL("../../src/lib/api/browser-session.ts",import.meta.url),"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {createBrowserSessionClient,readCsrfCookie,SessionError}=await import("data:text/javascript;base64,"+Buffer.from(compiled).toString("base64"));
const sample={id:"fixture-1",name:"Fixture",email:"fixture@example.invalid",locale:"ar"};
const json=(data,status=200,type="application/json")=>new Response(JSON.stringify(data),{status,headers:{"content-type":type}});
function browser(fetcher,cookie="XSRF-TOKEN=fixture%3D",origin="https://academy.example.invalid"){
 globalThis.window={location:{origin},fetch:fetcher};
 globalThis.document={cookie};
}
function cleanup(){delete globalThis.window;delete globalThis.document;}
test("CSRF cookie parsing decodes exactly once and rejects ambiguity or malformed input",()=>{
 assert.equal(readCsrfCookie("other=1; XSRF-TOKEN=abc%3D%3D"),"abc==");
 assert.equal(readCsrfCookie("XSRF-TOKEN=abc%2520"),"abc%20");
 for(const v of ["","other=1","XSRF-TOKEN=","XSRF-TOKEN=%ZZ","XSRF-TOKEN=a; XSRF-TOKEN=b","XSRF-TOKEN=%0A","XSRF-TOKEN=a%3Bb"])assert.throws(()=>readCsrfCookie(v),e=>e.kind==="csrf");
});
test("browser-only HTTPS and no custom remote origin",()=>{
 cleanup();assert.throws(()=>createBrowserSessionClient({locale:"en"}),/Browser session/);
 try{browser(async()=>{throw Error("unexpected");},"","http://example.invalid");assert.throws(()=>createBrowserSessionClient({locale:"en"}),/HTTPS/);}finally{cleanup();}
});
test("login obtains CSRF first and never uses bearer headers, storage, redirects or cache",async()=>{
 const calls=[];
 try{browser(async(url,init)=>{
  calls.push([url,init]);
  if(url.endsWith("/csrf-cookie"))return new Response(null,{status:204});
  return json({data:{user:{...sample,internal:"not returned"},session_authenticated:true}});
 });
 const c=createBrowserSessionClient({locale:"ar"});
 assert.deepEqual(await c.login(sample.email,"fixture-pw"),sample);
 assert.equal(calls.length,2);
 assert.equal(calls[0][0],"https://academy.example.invalid/sanctum/csrf-cookie");
 assert.equal(calls[1][0],"https://academy.example.invalid/api/v1/auth/login");
 assert.equal(calls[1][1].headers["X-XSRF-TOKEN"],"fixture=");
 assert.deepEqual(JSON.parse(calls[1][1].body),{email:sample.email,password:"fixture-pw"});
 for(const [,init] of calls){assert.equal(init.credentials,"same-origin");assert.equal(init.mode,"same-origin");assert.equal(init.redirect,"error");assert.equal(init.cache,"no-store");assert.equal(init.headers.Authorization,undefined);}
 }finally{cleanup();}
});
test("missing CSRF and bearer-shaped login response fail closed",async()=>{
 let calls=0;
 try{browser(async()=>{calls++;return new Response(null,{status:204});},"");
 await assert.rejects(createBrowserSessionClient({locale:"en"}).login(sample.email,"pw"),e=>e.kind==="csrf");assert.equal(calls,1);
 browser(async(url)=>url.endsWith("/csrf-cookie")?new Response(null,{status:204}):json({data:{user:sample,session_authenticated:true,access_token:"secret"}}));
 await assert.rejects(createBrowserSessionClient({locale:"en"}).login(sample.email,"pw"),e=>e.kind==="contract"&&!JSON.stringify(e).includes("secret"));
 }finally{cleanup();}
});
test("profile and logout only use fixed routes and return allowlisted data",async()=>{
 try{browser(async(url,init)=>{
 if(url.endsWith("/me")){assert.equal(init.method,"GET");assert.equal(init.headers["X-XSRF-TOKEN"],undefined);return json({data:{...sample,roles:["learner"],timezone:"Africa/Cairo",verification_status:"verified",private:"not returned"}});}
 assert.equal(url,"https://academy.example.invalid/api/v1/auth/logout");assert.equal(init.method,"POST");assert.equal(init.headers["X-XSRF-TOKEN"],"fixture=");assert.deepEqual(JSON.parse(init.body),{});return json({status:"success",message:"Logged out"});
 });
 const c=createBrowserSessionClient({locale:"en"});assert.deepEqual(await c.profile(),{...sample,roles:["learner"],timezone:"Africa/Cairo",verification_status:"verified"});await c.logout();
 }finally{cleanup();}
});
test("logout restores missing CSRF once and refuses an ambiguous refreshed token",async()=>{
 const csrf="https://academy.example.invalid/sanctum/csrf-cookie";
 const logout="https://academy.example.invalid/api/v1/auth/logout";
 for(const cookie of ["XSRF-TOKEN=restored%3D","XSRF-TOKEN=one; XSRF-TOKEN=two"]){
  const calls=[];
  try{browser(async(url,init)=>{
   calls.push([url,init.method]);
   if(url===csrf){globalThis.document.cookie=cookie;return new Response(null,{status:204});}
   assert.equal(url,logout);assert.equal(init.headers["X-XSRF-TOKEN"],"restored=");
   return json({status:"success",message:"Logged out"});
  },"");
  const c=createBrowserSessionClient({locale:"en"});
  if(cookie.includes(";")){
   await assert.rejects(c.logout(),e=>e.kind==="csrf");
   assert.deepEqual(calls,[[csrf,"GET"]]);
  }else{
   await c.logout();assert.deepEqual(calls,[[csrf,"GET"],[logout,"POST"]]);
  }
  }finally{cleanup();}
 }
});
test("401, 403, 419 and 429 remain distinguishable without response details or retries",async()=>{
 for(const status of [401,403,419,429,500]){
 let calls=0;try{browser(async()=>{calls++;return json({status,code:"UNAUTHORIZED",detail:"private"},status,"application/problem+json");});
 await assert.rejects(createBrowserSessionClient({locale:"ar"}).profile(),e=>e instanceof SessionError&&e.status===status&&e.kind===(status===419?"csrf":"http")&&!JSON.stringify(e).includes("private"));assert.equal(calls,1);
 }finally{cleanup();}
 }
});
test("concurrent auth mutation is rejected and timeout never retries",async()=>{
 let calls=0;
 try{browser(async(_url,init)=>{calls++;return new Promise((_resolve,reject)=>init.signal.addEventListener("abort",()=>reject(new Error("aborted"))));});
 const c=createBrowserSessionClient({locale:"en",timeoutMs:5});const first=c.login(sample.email,"pw");
 await assert.rejects(c.logout(),e=>e.kind==="busy");await assert.rejects(first,e=>e.kind==="timeout");assert.equal(calls,1);
 }finally{cleanup();}
});

test("independent clients sharing a browser module reject concurrent mutations and release the lock",async()=>{
 let release;const calls=[];
 try{
  browser(async(url,init)=>{
   calls.push([new URL(url).pathname,init.method]);
   if(url.endsWith("/csrf-cookie"))return new Promise(resolve=>{release=()=>resolve(new Response(null,{status:204}));});
   if(url.endsWith("/login"))return json({data:{user:sample,session_authenticated:true}});
   return json({status:"success",message:"Logged out"});
  });
  const first=createBrowserSessionClient({locale:"en"});
  const second=createBrowserSessionClient({locale:"ar"});
  const pending=first.login(sample.email,"fixture-pw");
  await assert.rejects(second.logout(),e=>e.kind==="busy");
  assert.deepEqual(calls,[["/sanctum/csrf-cookie","GET"]]);
  release();await pending;
  await second.logout();
  assert.deepEqual(calls,[["/sanctum/csrf-cookie","GET"],["/api/v1/auth/login","POST"],["/api/v1/auth/logout","POST"]]);
 }finally{cleanup();}
});

test("register obtains CSRF first, posts expected payload, enforces 201 and rejects bearer tokens",async()=>{
 const calls=[];
 try{
  browser(async(url,init)=>{
   calls.push([new URL(url).pathname,init.method,init.headers["X-XSRF-TOKEN"],init.body]);
   if(url.endsWith("/csrf-cookie"))return new Response(null,{status:204});
   return json({data:{user:{...sample,extra:"hidden"},session_authenticated:true}},201);
  });
  const c=createBrowserSessionClient({locale:"en"});
  const created=await c.register({
   name:sample.name,
   email:sample.email,
   password:"strong-password",
   password_confirmation:"strong-password",
   locale:"ar",
   timezone:"Africa/Cairo",
  });
  assert.deepEqual(created,sample);
  assert.equal(calls.length,2);
  assert.equal(calls[0][0],"/sanctum/csrf-cookie");
  assert.equal(calls[1][0],"/api/v1/auth/register");
  assert.equal(calls[1][1],"POST");
  assert.equal(calls[1][2],"fixture=");
  assert.deepEqual(JSON.parse(calls[1][3]),{
   name:sample.name,
   email:sample.email,
   password:"strong-password",
   password_confirmation:"strong-password",
   locale:"ar",
   timezone:"Africa/Cairo",
  });
  browser(async(url)=>url.endsWith("/csrf-cookie")?new Response(null,{status:204}):json({data:{user:sample,session_authenticated:true,access_token:"secret"}},201));
  await assert.rejects(
   createBrowserSessionClient({locale:"en"}).register({name:"A",email:"a@example.invalid",password:"12345678",password_confirmation:"12345678"}),
   e=>e.kind==="contract"&&!JSON.stringify(e).includes("secret"),
  );
  await assert.rejects(
   createBrowserSessionClient({locale:"en"}).register({name:"A",email:"a@example.invalid",password:"12345678",password_confirmation:"mismatch"}),
   /Invalid registration input/,
  );
 }finally{cleanup();}
});

test("register maps RFC 7807 422 problem+json errors via mapProblem without retries",async()=>{
 const problemSrc=readFileSync(new URL("../../src/lib/forms/problem-errors.ts",import.meta.url),"utf8");
 const problemCode=ts.transpileModule(problemSrc,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 const {mapFormProblem}=await import("data:text/javascript;base64,"+Buffer.from(problemCode).toString("base64"));
 let postCalls=0;
 try{
  browser(async(url)=>{
   if(url.endsWith("/csrf-cookie"))return new Response(null,{status:204});
   postCalls++;
   return json({
    type:"https://usaydacademy.com/problems/validation",
    title:"Validation failed",
    status:422,
    detail:"Private SQL trace must never leak",
    instance:"/api/v1/auth/register",
    code:"VALIDATION_ERROR",
    errors:{email:["already taken"]},
   },422,"application/problem+json");
  });
  const c=createBrowserSessionClient({locale:"en",mapProblem:mapFormProblem});
  await assert.rejects(
   c.register({name:"Fixture",email:"dup@example.invalid",password:"12345678",password_confirmation:"12345678"}),
   e=>e instanceof SessionError
    &&e.status===422
    &&e.code==="VALIDATION_ERROR"
    &&e.problem?.fieldErrors?.email==="Enter a valid value."
    &&!JSON.stringify(e.problem).includes("Private SQL")
    &&!JSON.stringify(e.problem).includes("already taken"),
  );
  assert.equal(postCalls,1);
 }finally{cleanup();}
});
