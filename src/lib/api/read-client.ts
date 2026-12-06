// Server-only consumption boundary. No login, cookie mutation or browser token storage.
export type Locale = "ar" | "en";
export type Profile = {id:string;name:string;email:string;locale:Locale;timezone:string;roles:string[];verification_status:string};
export type RegionalPreferences = {locale:Locale;country_selected:string;timezone_id:string};
export type TimezoneInfo = {id:string;city_label_en:string;city_label_ar?:string;utc_offset_now:string};
type Dict=Record<string,unknown>;
const record=(v:unknown):v is Dict=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const string=(v:unknown):v is string=>typeof v==="string";
const locale=(v:unknown):v is Locale=>v==="ar"||v==="en";
const profile=(v:unknown):v is Profile=>record(v)&&string(v.id)&&string(v.name)&&string(v.email)&&locale(v.locale)&&string(v.timezone)&&Array.isArray(v.roles)&&v.roles.every(string)&&string(v.verification_status);
const prefs=(v:unknown):v is RegionalPreferences=>record(v)&&locale(v.locale)&&string(v.country_selected)&&/^[A-Z]{2}$/.test(v.country_selected)&&string(v.timezone_id);
const zone=(v:unknown):v is TimezoneInfo=>record(v)&&string(v.id)&&string(v.city_label_en)&&(v.city_label_ar===undefined||string(v.city_label_ar))&&string(v.utc_offset_now)&&/^[+-][0-9]{2}:[0-9]{2}$/.test(v.utc_offset_now);
export class ApiReadError extends Error {
  constructor(public readonly kind:"http"|"network"|"timeout"|"contract",public readonly status?:number,public readonly code?:string) {
    super("Usayd API read failed");this.name="ApiReadError";
  }
}
function origin(value:string):string {
  const url=new URL(value);
  const loopback=["127.0.0.1","localhost","[::1]"].includes(url.hostname);
  if ((url.protocol!=="https:"&&!(url.protocol==="http:"&&loopback))||url.username||url.password||url.pathname!=="/"||url.search||url.hash) throw new Error("Invalid API origin");
  return url.origin;
}
export function createReadClient(config:{origin:string;locale:Locale;fetcher?:typeof fetch;timeoutMs?:number}) {
  if(typeof window!=="undefined") throw new Error("Server-side API client only");
  const base=origin(config.origin);
  const fetcher=config.fetcher??fetch;
  const timeout=config.timeoutMs??10000;
  if(!Number.isInteger(timeout)||timeout<1||timeout>30000) throw new Error("Invalid API timeout");
  async function read<T>(path:string,guard:(v:unknown)=>v is T,token?:string):Promise<T> {
    if(token!==undefined&&(!token||token.length>4096||!/^[!-~]+$/.test(token))) throw new Error("Invalid bearer token");
    const headers:Record<string,string>={Accept:"application/json","Accept-Language":config.locale};
    if(token!==undefined) headers.Authorization="Bearer "+token;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeout);
    try{
      const response=await fetcher(base+path,{method:"GET",headers,cache:"no-store",redirect:"error",credentials:"omit",signal:controller.signal});
      const type=response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
      if(!response.ok){
        let code:string|undefined;
        if(type==="application/problem+json") {
          try { const body:unknown=await response.json(); if(record(body)&&string(body.code)&&/^[A-Z][A-Z0-9_]{0,79}$/.test(body.code)) code=body.code; } catch { /* never expose raw error body */ }
        }
        throw new ApiReadError("http",response.status,code);
      }
      if(type!=="application/json") throw new ApiReadError("contract",response.status);
      let body:unknown;
      try {body=await response.json();} catch {throw new ApiReadError("contract",response.status);}
      if(!record(body)||!guard(body.data)) throw new ApiReadError("contract",response.status);
      return body.data;
    }catch(error){
      if(controller.signal.aborted) throw new ApiReadError("timeout");
      if(error instanceof ApiReadError) throw error;
      throw new ApiReadError("network");
    }finally{clearTimeout(timer);}
  }
  return {
    profile(token:string){if(!token)throw new Error("Authentication required");return read("/api/v1/me",profile,token);},
    preferences(token:string){if(!token)throw new Error("Authentication required");return read("/api/v1/me/preferences",prefs,token);},
    timezones(input:{search?:string;country?:string}={}){
      const query=new URLSearchParams();
      if(input.search!==undefined){if(input.search.length>100)throw new Error("Search too long");query.set("search",input.search);}
      if(input.country!==undefined){if(!/^[A-Z]{2}$/.test(input.country))throw new Error("Invalid country");query.set("country",input.country);}
      return read("/api/v1/public/timezones"+(query.size?"?"+query.toString():""),(v):v is TimezoneInfo[]=>Array.isArray(v)&&v.every(zone));
    },
  };
}
