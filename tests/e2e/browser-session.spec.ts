import {test,expect} from "@playwright/test";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {resolve} from "node:path";

const source=readFileSync(resolve(process.cwd(),"src/lib/api/browser-session.ts"),"utf8");
const moduleSource=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const fixture={id:"fixture-1",name:"Fixture",email:"fixture@example.invalid",locale:"ar"};

// Browser transport fixture only: no production route and no claim of Laravel integration.
test("browser client bootstraps CSRF, uses HttpOnly session and logs out without bearer storage",async({page,context,baseURL})=>{
 if(!baseURL)throw Error("Missing baseURL");
 const calls:string[]=[];
 await page.route("**/sanctum/csrf-cookie",async route=>{
   calls.push("csrf");
   await context.addCookies([{name:"XSRF-TOKEN",value:"fixture%3D",url:baseURL}]);
   if(calls.length===1)await context.addCookies([{name:"usayd_fixture_session",value:"fixture-cookie",url:baseURL,httpOnly:true}]);
   await route.fulfill({status:204});
 });
 await page.route("**/api/v1/auth/login",async route=>{
   calls.push("login");
   const request=route.request();
   expect(request.method()).toBe("POST");
   expect(await request.headerValue("x-xsrf-token")).toBe("fixture=");
   expect(await request.headerValue("authorization")).toBeNull();
   expect(request.postDataJSON()).toEqual({email:fixture.email,password:"fixture-pw"});
   await route.fulfill({json:{data:{user:fixture,session_authenticated:true}}});
 });
 await page.route("**/api/v1/me",async route=>{
   calls.push("profile");
   expect(await route.request().headerValue("authorization")).toBeNull();
   await context.clearCookies({name:"XSRF-TOKEN"});
   await route.fulfill({json:{data:{...fixture,roles:["learner"],timezone:"Africa/Cairo",verification_status:"verified"}}});
 });
 await page.route("**/api/v1/auth/logout",async route=>{
   calls.push("logout");
   expect(await route.request().headerValue("x-xsrf-token")).toBe("fixture=");
   expect((await context.cookies()).some(c=>c.name==="usayd_fixture_session"&&c.httpOnly)).toBe(true);
   await context.clearCookies({name:"usayd_fixture_session"});
   await route.fulfill({json:{status:"success",message:"Logged out"}});
 });
 await page.goto("/");
 const result=await page.evaluate(async({source,email})=>{
   const url=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));
   try{
     const {createBrowserSessionClient}=await import(url);
     const c=createBrowserSessionClient({locale:"ar"});
     const logged=await c.login(email,"fixture-pw");
     const visible=document.cookie;
     const profile=await c.profile();
     await c.logout();
     return {logged,profile,visible,local:localStorage.length,session:sessionStorage.length};
   }finally{URL.revokeObjectURL(url);}
 },{source:moduleSource,email:fixture.email});
 expect(result.logged).toEqual(fixture);
 expect(result.profile.roles).toEqual(["learner"]);
 expect(result.visible).toContain("XSRF-TOKEN=");
 expect(result.visible).not.toContain("usayd_fixture_session");
 expect(result.local).toBe(0);
 expect(result.session).toBe(0);
 expect(calls).toEqual(["csrf","login","profile","csrf","logout"]);
 expect((await context.cookies()).some(c=>c.name==="usayd_fixture_session")).toBe(false);
});
