// Browser-only, same-origin session transport. No bearer credentials or storage.
// Requires an explicitly provisioned same-origin Laravel routing boundary before use.
import type { FormProblem } from "../forms/problem-errors";
export type SessionLocale = "ar" | "en";
export type SessionUser = {id:string; name:string; email:string; locale:SessionLocale};
export type SessionProfile = SessionUser & {timezone:string; roles:string[]; verification_status:string};
export type RegisterInput = {name:string; email:string; password:string; password_confirmation:string; locale?:SessionLocale; timezone?:string; phone?:string};
export const REGISTER_FIELDS = ["name","email","password","password_confirmation","locale","timezone","phone"] as const;
type Dict = Record<string, unknown>;
type FailureKind = "http" | "network" | "timeout" | "contract" | "csrf" | "busy";
const record = (value:unknown):value is Dict => !!value && typeof value==="object" && !Array.isArray(value);
const text = (value:unknown):value is string => typeof value==="string";
const locale = (value:unknown):value is SessionLocale => value==="ar" || value==="en";
const user = (value:unknown):value is SessionUser => record(value) && text(value.id) && value.id.length>0
  && text(value.name) && text(value.email) && locale(value.locale);
function profile(value:unknown):value is SessionProfile {
  if(!record(value))return false;
  const fields=value as Dict;
  return user(value) && text(fields.timezone) && Array.isArray(fields.roles)
    && fields.roles.every(text) && text(fields.verification_status);
}
function extractUser(value:SessionUser):SessionUser {
  return {id:value.id,name:value.name,email:value.email,locale:value.locale};
}
export class SessionError extends Error {
  constructor(
    public readonly kind:FailureKind,
    public readonly status?:number,
    public readonly code?:string,
    public readonly problem?:FormProblem<string>,
  ) {
    super("Usayd session request failed");this.name="SessionError";
  }
}
// Only XSRF-TOKEN is readable; the Laravel session cookie must remain HttpOnly.
// Reject duplicates (e.g. conflicting cookie paths/domains), malformed escapes and unsafe values.
export function readCsrfCookie(cookieHeader:string):string {
  const values=cookieHeader.split(";").map(part=>part.trim()).filter(part=>part.startsWith("XSRF-TOKEN="));
  if(values.length!==1)throw new SessionError("csrf");
  let token:string;
  try {token=decodeURIComponent(values[0].slice("XSRF-TOKEN=".length));}
  catch {throw new SessionError("csrf");}
  if(!token||token.length>8192||!/^[!-~]+$/.test(token)||token.includes(";"))throw new SessionError("csrf");
  return token;
}
type Options = {
  locale:SessionLocale;
  timeoutMs?:number;
  mapProblem?:(status:number,contentType:string|null,body:unknown,fields:readonly string[],locale:SessionLocale)=>FormProblem<string>;
};
// All client instances in this loaded browser module share the session cookie.
// Serialize login/logout across them, not only within one component instance.
// This is not a cross-tab lock or a substitute for server-side session controls.
let mutationInFlight=false;
export function createBrowserSessionClient(options:Options) {
  if(typeof window==="undefined"||typeof document==="undefined")throw new Error("Browser session client only");
  if(!locale(options.locale))throw new Error("Invalid locale");
  const origin=window.location.origin;
  const parsed=new URL(origin);
  if(parsed.protocol!=="https:"&&!(parsed.protocol==="http:"&&parsed.hostname==="127.0.0.1"))throw new Error("HTTPS required");
  const timeout=options.timeoutMs??10000;
  if(!Number.isInteger(timeout)||timeout<1||timeout>30000)throw new Error("Invalid timeout");
  async function request(method:"GET"|"POST",path:string,status:number,body?:Dict,csrf?:string,fields:readonly string[]=[]):Promise<unknown> {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeout);
    const headers:Record<string,string>={Accept:"application/json","Accept-Language":options.locale};
    if(body!==undefined)headers["Content-Type"]="application/json";
    if(csrf!==undefined)headers["X-XSRF-TOKEN"]=csrf;
    try {
      const response=await window.fetch(origin+path,{method,headers,
        ...(body!==undefined?{body:JSON.stringify(body)}:{}),
        credentials:"same-origin",mode:"same-origin",redirect:"error",cache:"no-store",signal:controller.signal});
      if(response.status===204&&status===204)return undefined;
      const rawType=response.headers.get("content-type");
      const media=rawType?.split(";")[0].trim().toLowerCase();
      if(!response.ok){
        let code:string|undefined;
        let problem:FormProblem<string>|undefined;
        if(media==="application/problem+json"){
          try{
            const raw:unknown=await response.json();
            if(record(raw)&&raw.status===response.status&&text(raw.code)&&/^[A-Z][A-Z0-9_]{0,79}$/.test(raw.code))code=raw.code;
            if(fields.length&&options.mapProblem)problem=options.mapProblem(response.status,rawType,raw,fields,options.locale);
          }catch{/* never expose response body */}
        }
        throw new SessionError(response.status===419?"csrf":"http",response.status,code,problem);
      }
      if(response.status!==status||media!=="application/json")throw new SessionError("contract",response.status);
      try{return await response.json() as unknown;}
      catch{throw new SessionError("contract",response.status);}
    }catch(error){
      if(controller.signal.aborted)throw new SessionError("timeout");
      if(error instanceof SessionError)throw error;
      throw new SessionError("network");
    }finally{clearTimeout(timer);}
  }
  async function mutate<T>(action:()=>Promise<T>):Promise<T> {
    if(mutationInFlight)throw new SessionError("busy");
    mutationInFlight=true;
    try{return await action();}finally{mutationInFlight=false;}
  }
  return {
    // This verifies session shape, not MFA completion, role permission or launch eligibility.
    // Caller must not expose login or protected routes before the remaining release gates.
    async login(email:string,password:string):Promise<SessionUser>{
      if(!text(email)||!email.trim()||email.length>255||!text(password)||!password.length||password.length>4096)throw new Error("Invalid credentials input");
      return mutate(async()=>{
        await request("GET","/sanctum/csrf-cookie",204);
        const token=readCsrfCookie(document.cookie);
        const payload=await request("POST","/api/v1/auth/login",200,{email:email.trim(),password},token);
        if(!record(payload)||!record(payload.data)||payload.data.session_authenticated!==true
          ||["access_token","refresh_token","token_type","expires_in"].some(key=>Object.hasOwn(payload.data as Dict,key))
          ||!user(payload.data.user))throw new SessionError("contract",200);
        return extractUser(payload.data.user);
      });
    },
    async register(input:RegisterInput):Promise<SessionUser>{
      if(!text(input.name)||!input.name.trim()||input.name.trim().length>255
        ||!text(input.email)||!input.email.trim()||input.email.trim().length>255
        ||!text(input.password)||input.password.length<8||input.password.length>4096
        ||!text(input.password_confirmation)||input.password_confirmation!==input.password
        ||(input.locale!==undefined&&!locale(input.locale))
        ||(input.timezone!==undefined&&(!text(input.timezone)||input.timezone.trim().length>64))
        ||(input.phone!==undefined&&input.phone!==null&&input.phone!==""&&(!text(input.phone)||!/^\+[1-9]\d{1,14}$/.test(input.phone.trim())))) {
        throw new Error("Invalid registration input");
      }
      const tz=input.timezone?.trim();
      const phone=input.phone?.trim();
      return mutate(async()=>{
        await request("GET","/sanctum/csrf-cookie",204);
        const token=readCsrfCookie(document.cookie);
        const body:Dict={
          name:input.name.trim(),
          email:input.email.trim(),
          password:input.password,
          password_confirmation:input.password_confirmation,
          locale:input.locale??options.locale,
          ...(tz?{timezone:tz}:{}),
          ...(phone?{phone}:{}),
        };
        const payload=await request("POST","/api/v1/auth/register",201,body,token,REGISTER_FIELDS);
        if(!record(payload)||!record(payload.data)||payload.data.session_authenticated!==true
          ||["access_token","refresh_token","token_type","expires_in"].some(key=>Object.hasOwn(payload.data as Dict,key))
          ||!user(payload.data.user))throw new SessionError("contract",201);
        return extractUser(payload.data.user);
      });
    },
    async profile():Promise<SessionProfile>{
      const payload=await request("GET","/api/v1/me",200);
      if(!record(payload)||!profile(payload.data))throw new SessionError("contract",200);
      const p=payload.data;
      return {...extractUser(p),timezone:p.timezone,roles:[...p.roles],verification_status:p.verification_status};
    },
    async logout():Promise<void>{
      return mutate(async()=>{
        let token:string;
        try{token=readCsrfCookie(document.cookie);}
        catch(error){
          if(!(error instanceof SessionError)||error.kind!=="csrf")throw error;
          await request("GET","/sanctum/csrf-cookie",204);
          token=readCsrfCookie(document.cookie);
        }
        const payload=await request("POST","/api/v1/auth/logout",200,{},token);
        if(!record(payload)||payload.status!=="success"||!text(payload.message))throw new SessionError("contract",200);
      });
    },
  };
}
