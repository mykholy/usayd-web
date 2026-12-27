import test from "node:test";
import assert from "node:assert/strict";
import {stagingSessionIngress} from "../../src/lib/api/staging-session-ingress.mjs";
const web = "https://usayd-web-staging.mavvix.com";
const api = "https://usayd-api-staging.mavvix.com";
const session = "usayd_staging_session=fixture; Path=/; Secure; HttpOnly; SameSite=Lax";
const csrf = "XSRF-TOKEN=fixture; Path=/; Secure; SameSite=Lax";
const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":status>=400?"application/problem+json":"application/json"}});
const get = (path, headers={}) => new Request(web+path,{headers});
const post = (path, headers={}, body="{}") => new Request(web+path,{method:"POST",headers:{origin:web,"content-type":"application/json","x-xsrf-token":"fixture",...headers},body});
function bootstrap(lines) {
  const headers = new Headers();
  for (const line of lines) headers.append("set-cookie", line);
  return new Response(null,{status:204,headers});
}
test("exact bootstrap target preserves two independent host-only cookies, no cache", async()=>{
  const result = await stagingSessionIngress(get("/sanctum/csrf-cookie",{"cookie":"display=dark; XSRF-TOKEN=fixture; usayd_staging_session=fixture","x-forwarded-host":"bad.invalid"}),async(url,init)=>{
    assert.equal(url,api+"/sanctum/csrf-cookie");
    assert.equal(init.method,"GET");
    assert.equal(init.headers.get("origin"),web);
    assert.equal(init.headers.get("cookie"),"XSRF-TOKEN=fixture; usayd_staging_session=fixture");
    assert.equal(init.headers.has("x-forwarded-host"),false);
    assert.equal(init.redirect,"manual");
    assert.equal(init.cache,"no-store");
    return bootstrap([csrf,session]);
  });
  assert.equal(result.status,204);
  assert.deepEqual(result.headers.getSetCookie(),[csrf,session]);
  assert.equal(result.headers.get("cache-control"),"no-store");
});
test("unknown paths, methods, query strings and wrong public origin never forward", async()=>{
  for (const req of [
    get("/api/v1/auth/register"),get("/api/v1/admin/users"),get("/api/v1/me?next=x"),
    get("/api/v1/me/"),get("/api/v1/%6de"),get("/api/v1/auth/login"),
    new Request("https://bad.invalid/api/v1/me"),
  ]) {
    const response = await stagingSessionIngress(req,()=>assert.fail("unexpected upstream"));
    assert.ok([404,405].includes(response.status));
  }
});
test("foreign origin/referer, cross-site, bearer and missing CSRF fail closed",async()=>{
  const rows=[
    [get("/api/v1/me",{origin:"https://sibling.mavvix.com"}),403],
    [get("/api/v1/me",{referer:"https://sibling.mavvix.com/x"}),403],
    [get("/api/v1/me",{"sec-fetch-site":"same-site"}),403],
    [get("/api/v1/me",{authorization:"Bearer fixture"}),403],
    [post("/api/v1/auth/login",{origin:"null"}),403],
    [new Request(web+"/api/v1/auth/login",{method:"POST",body:"{}"}),403],
    [post("/api/v1/auth/logout",{"x-xsrf-token":""}),419],
    [post("/api/v1/auth/logout",{"x-xsrf-token":"a;b"}),419],
    [post("/api/v1/auth/login",{"content-type":"text/plain"}),415],
    [post("/api/v1/auth/login",{},"a".repeat(24*1024+1)),413],
    [get("/api/v1/me",{cookie:"usayd_staging_session=a; usayd_staging_session=b"}),400],
  ];
  for (const [req,status] of rows) assert.equal((await stagingSessionIngress(req,()=>assert.fail("unexpected upstream"))).status,status);
});
test("login and logout forward only their fixed methods, own cookie and CSRF to server",async()=>{
  for (const path of ["/api/v1/auth/login","/api/v1/auth/logout"]){
    const response=await stagingSessionIngress(post(path,{cookie:"other=private; usayd_staging_session=fixture","accept-language":"ar","x-extra":"private"}),async(url,init)=>{
      assert.equal(url,api+path);
      assert.equal(init.method,"POST");
      assert.equal(init.headers.get("cookie"),"usayd_staging_session=fixture");
      assert.equal(init.headers.get("x-xsrf-token"),"fixture");
      assert.equal(init.headers.get("accept-language"),"ar");
      assert.equal(init.headers.has("x-extra"),false);
      assert.equal(new TextDecoder().decode(init.body),"{}");
      return json({status:419,code:"CSRF_MISMATCH"},419);
    });
    assert.equal(response.status,419);
    assert.equal(response.headers.get("cache-control"),"no-store");
  }
});
test("anonymous denial is preserved; no auth or data is fabricated",async()=>{
  const resp=await stagingSessionIngress(get("/api/v1/me"),async(url)=>{
    assert.equal(url,api+"/api/v1/me");
    return json({status:401,code:"UNAUTHORIZED"},401);
  });
  assert.equal(resp.status,401);
  assert.equal((await resp.json()).code,"UNAUTHORIZED");
});
test("unsafe upstream cookies are rejected, never rewritten or leaked",async()=>{
  for(const bad of [
    session+"; Domain=.mavvix.com",session+"; Domain=usayd-web-staging.mavvix.com",
    session.replace("; HttpOnly",""),session.replace("; Secure",""),
    session.replace("Path=/","Path=/api"),session.replace("SameSite=Lax","SameSite=None"),
    csrf+"; HttpOnly","unrelated=fixture; Path=/; Secure; SameSite=Lax",
  ]){
    const response=await stagingSessionIngress(get("/sanctum/csrf-cookie"),async()=>bootstrap([bad]));
    assert.equal(response.status,502);
    assert.equal(response.headers.has("set-cookie"),false);
  }
  assert.equal((await stagingSessionIngress(get("/sanctum/csrf-cookie"),async()=>bootstrap([csrf,csrf]))).status,502);
  assert.equal((await stagingSessionIngress(get("/sanctum/csrf-cookie"),async()=>bootstrap([csrf]))).status,502);
});
test("upstream redirect, wrong media/status, oversize response and network errors fail closed",async()=>{
  for(const upstream of [
    ()=>new Response(null,{status:302,headers:{location:"https://bad.invalid"}}),
    ()=>new Response("html",{status:200,headers:{"content-type":"text/html"}}),
    ()=>new Response(null,{status:204}),
    ()=>new Response("x".repeat(64*1024+1),{status:200,headers:{"content-type":"application/json","set-cookie":session}}),
    ()=>{throw Error("network detail");}
  ]) {
    const response=await stagingSessionIngress(get("/api/v1/me"),upstream);
    assert.equal(response.status,502);
    assert.equal(response.headers.has("location"),false);
    assert.equal(response.headers.has("set-cookie"),false);
    assert.equal(await response.text(),"");
  }
});
test("successful server response is forwarded unchanged, with no inferred role or authentication",async()=>{
  const profile = {data:{id:"fixture",locale:"en",roles:["learner"]}};
  const response=await stagingSessionIngress(get("/api/v1/me",{cookie:"usayd_staging_session=fixture"}),async(url,init)=>{
    assert.equal(url,api+"/api/v1/me");
    assert.equal(init.headers.get("cookie"),"usayd_staging_session=fixture");
    return json(profile);
  });
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),profile);
});
