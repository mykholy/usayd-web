import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const source=readFileSync(new URL("../../src/lib/api/verify-login.ts",import.meta.url),"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {verifyLogin}=await import("data:text/javascript;base64,"+Buffer.from(compiled).toString("base64"));
const user={id:"1",email:"fixture@example.invalid",name:"Fixture",locale:"en"};
const profile={...user,roles:["learner"],timezone:"Africa/Cairo",verification_status:"verified"};
test("login requires own authenticated profile before returning success",async()=>{
 const calls=[];
 const transport={login:async(email,password)=>{calls.push("login");assert.equal(email,user.email);assert.equal(password,"fixture");return user;},profile:async()=>{calls.push("profile");return profile;}};
 assert.deepEqual(await verifyLogin(transport,user.email,"fixture"),profile);
 assert.deepEqual(calls,["login","profile"]);
});
test("different profile ID or email cannot return verified success",async()=>{
 for(const other of [{...profile,id:"2"},{...profile,email:"other@example.invalid"}]){
  await assert.rejects(verifyLogin({login:async()=>user,profile:async()=>other},user.email,"fixture"),/Session identity mismatch/);
 }
});
test("login rejection does not call profile or retry",async()=>{
 let calls=0;
 await assert.rejects(verifyLogin({login:async()=>{calls++;throw Error("denied");},profile:async()=>{calls++;return profile;}},user.email,"fixture"),/denied/);
 assert.equal(calls,1);
});
test("profile rejection is not a successful login and does not repeat mutation",async()=>{
 let calls=0;
 await assert.rejects(verifyLogin({login:async()=>{calls++;return user;},profile:async()=>{calls++;throw Error("unavailable");}},user.email,"fixture"),/unavailable/);
 assert.equal(calls,2);
});

test("a coherent but different login account cannot be accepted",async()=>{
 let profileCalls=0;
 await assert.rejects(verifyLogin({login:async()=>user,profile:async()=>{profileCalls++;return profile;}},"other@example.invalid","fixture"),/Session identity mismatch/);
 assert.equal(profileCalls,0);
});
test("email comparison tolerates whitespace and case in submitted login",async()=>{
 assert.deepEqual(await verifyLogin({login:async()=>user,profile:async()=>profile},"  FIXTURE@example.invalid  ","fixture"),profile);
});
