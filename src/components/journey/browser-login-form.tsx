"use client";
import {useEffect,useRef,useState,useSyncExternalStore} from "react";
import type {FormEvent} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import type {Locale} from "../../lib/preferences/display";
import {createBrowserSessionClient,SessionError} from "../../lib/api/browser-session";
import {verifyLogin} from "../../lib/api/verify-login";

const copy={
 ar:{
  email:"البريد الإلكتروني",password:"كلمة المرور",show:"إظهار كلمة المرور",hide:"إخفاء كلمة المرور",
  submit:"تسجيل الدخول",busy:"جارٍ التحقق",invalid:"تحقق من البريد الإلكتروني وكلمة المرور.",
  denied:"لا يمكن الدخول إلى هذا الحساب.",retry:"تعذر التحقق من الجلسة. حاول مرة أخرى.",
  rate:"محاولات كثيرة. حاول لاحقًا.",verified:"تم التحقق من جلسة الدخول بنجاح.",
  goAdmin:"لوحة الإدارة",goTeacher:"بوابة المعلم",goLearner:"بوابة المتعلم",
  logout:"تسجيل الخروج",loggingOut:"جارٍ الخروج...",
 },
 en:{
  email:"Email address",password:"Password",show:"Show password",hide:"Hide password",
  submit:"Sign in",busy:"Verifying",invalid:"Check your email and password.",
  denied:"This account cannot sign in.",retry:"Unable to verify the session. Try again.",
  rate:"Too many attempts. Try again later.",verified:"Your session is verified.",
  goAdmin:"Open Admin Portal",goTeacher:"Open Teacher Portal",goLearner:"Open Learner Portal",
  logout:"Sign out",loggingOut:"Signing out...",
 },
} as const;

const subscribeHydration=()=>()=>{};
const clientSnapshot=()=>true;
const serverSnapshot=()=>false;

function portalLinks(roles:readonly string[],locale:Locale){
 const c=copy[locale];
 const set=new Set(roles.map(r=>r.toLowerCase()));
 const links:{href:string;label:string;primary:boolean}[]=[];
 if(set.has("admin"))links.push({href:"/admin",label:c.goAdmin,primary:true});
 if(set.has("teacher"))links.push({href:"/teacher",label:c.goTeacher,primary:links.length===0});
 if(set.has("learner")||links.length===0)links.push({href:"/learner",label:c.goLearner,primary:links.length===0});
 return links;
}

// Staging/QA integration form; mounted only when isStagingLoginEnabled() is true.
export function BrowserLoginForm({locale}:{locale:Locale}){
 const c=copy[locale];
 const router=useRouter();
 const hydrated=useSyncExternalStore(subscribeHydration,clientSnapshot,serverSnapshot);
 const [show,setShow]=useState(false);
 const [state,setState]=useState<"idle"|"pending"|"verified"|"signingOut">("idle");
 const [roles,setRoles]=useState<string[]>([]);
 const [error,setError]=useState("");
 const inFlight=useRef(false);
 const summary=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(error||state==="verified")summary.current?.focus();},[error,state]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!hydrated||inFlight.current||state==="verified"||state==="signingOut")return;
  const form=event.currentTarget;
  const data=new FormData(form);
  const email=data.get("email"),password=data.get("password");
  if(typeof email!=="string"||typeof password!=="string"||!email.trim()||!password||email.length>255||password.length>4096){setError(c.invalid);return;}
  inFlight.current=true;setState("pending");setError("");
  try{
   const profile=await verifyLogin(createBrowserSessionClient({locale}),email.trim(),password);
   setRoles(profile.roles);
   form.reset();setShow(false);setState("verified");
  }catch(err){
   setError(err instanceof SessionError&&err.status===401?c.invalid:err instanceof SessionError&&err.status===403?c.denied:err instanceof SessionError&&err.status===429?c.rate:c.retry);
   const field=form.elements.namedItem("password");
   if(field instanceof HTMLInputElement)field.value="";
   setShow(false);setState("idle");
  }finally{inFlight.current=false;}
 }
 async function handleLogout(){
  setState("signingOut");
  try{await createBrowserSessionClient({locale}).logout();}catch{/* reset local view even if expired */}
  setRoles([]);setState("idle");router.refresh();
 }
 const ctas=state==="verified"?portalLinks(roles,locale):[];
 return <form method="post" onSubmit={submit} className="u-col" aria-busy={state==="pending"||state==="signingOut"||undefined}>
  <fieldset disabled={!hydrated||state!=="idle"} className="u-col" style={{border:0,padding:0,margin:0,minInlineSize:0}}>
   <legend className="u-sr">{c.submit}</legend>
   <label className="u-field">{c.email}<input className="u-input" type="email" name="email" autoComplete="username" required maxLength={255} dir="ltr"/></label>
   <label className="u-field">{c.password}<input className="u-input" type={show?"text":"password"} name="password" autoComplete="current-password" required maxLength={4096}/></label>
   <button type="button" className="u-btn s" aria-pressed={show} onClick={()=>setShow(value=>!value)}>{show?c.hide:c.show}</button>
   <button type="submit" className="u-btn p">{state==="pending"?c.busy:c.submit}</button>
  </fieldset>
  {(error||state==="verified")&&<p ref={summary} tabIndex={-1} role={error?"alert":"status"} className={error?"u-help err":"u-cap"}>{error||c.verified}</p>}
  {state==="verified"&&<div className="u-col" style={{display:"grid",gap:10}}>
   {ctas.map(cta=><Link key={cta.href} href={cta.href} className={cta.primary?"u-btn p":"u-btn s"}>{cta.label}</Link>)}
   <button type="button" className="u-btn s" onClick={()=>void handleLogout()}>{c.logout}</button>
  </div>}
 </form>;
}
