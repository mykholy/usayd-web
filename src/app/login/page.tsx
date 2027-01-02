import Link from "next/link";
import {headers} from "next/headers";
import {prelaunchMetadata} from "@/lib/publication/seo";
import {AuthShell} from "@/components/layout/shells";
import {Button} from "@/components/ui/primitives";
import {BrowserLoginForm} from "@/components/journey/browser-login-form";
import {isStagingLoginEnabled} from "@/lib/publication/staging-auth";
import {messages} from "@/lib/preferences/display";
import {readDisplayPreferences} from "@/lib/preferences/server";
import {setLocale,setTheme} from "../display-actions";
import "../../styles/login-preview.css";

const copy={
 ar:{eyebrow:"رحلتك التعليمية",headline:"خطوة أقرب إلى القرآن.",description:"مساحة تعليمية نعمل على تجهيزها للحفظ والتلاوة وتعلّم العربية.",title:"تسجيل الدخول",intro:"أهلًا بك في أكاديمية أُسَيْد",closed:"تسجيل الدخول غير متاح حاليًا.",note:"نعمل على تجهيز الدخول الآمن. لا تدخل أو ترسل أي بيانات حساب قبل إتاحة الخدمة.",home:"العودة للرئيسية",programs:"استكشف البرامج المخطّط لها"},
 en:{eyebrow:"Your learning journey",headline:"A step closer to the Quran.",description:"A learning space we are preparing for memorization, recitation and Arabic.",title:"Sign in",intro:"Welcome to Usayd Academy",closed:"Sign in is currently unavailable.",note:"We are preparing secure sign-in. Do not enter or send account information before the service opens.",home:"Back to home",programs:"Explore planned programs"}
} as const;

function LoginArt(){
 return <svg className="login-art" viewBox="0 0 360 300" aria-hidden="true" focusable="false">
  <path d="M45 284V145a135 135 0 0 1 270 0v139Z" fill="#17363B" stroke="#E8B04B" strokeOpacity=".65"/>
  <path d="M65 284V148a115 115 0 0 1 230 0v136M88 284V152a92 92 0 0 1 184 0v132" fill="none" stroke="#E8B04B" strokeOpacity=".35"/>
  <circle cx="180" cy="116" r="51" fill="#E8B04B" opacity=".12"/>
  <path d="M180 60v17m-9-8h18M112 115v10m-5-5h10m136-5v10m-5-5h10" stroke="#F0C25F" strokeWidth="2" strokeLinecap="round"/>
  <path d="M180 226c-32-22-58-28-94-19v-62c31-8 66 2 94 22 28-20 63-30 94-22v62c-36-9-62-3-94 19Z" fill="#F3EBDA"/>
  <path d="M180 167v59M99 163c22-2 42 4 67 17m28 0c25-13 45-19 67-17" stroke="#835A10" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
  <path d="M133 248h94M151 260h58" stroke="#E8B04B" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round"/>
 </svg>;
}

export async function generateMetadata(){
 const {locale}=await readDisplayPreferences();
 return prelaunchMetadata(locale,{title:copy[locale].title,description:copy[locale].closed});
}

export default async function LoginPage(){
 const {locale,theme}=await readDisplayPreferences();
 const headerList = await headers();
 const host = headerList.get("host") ?? "";
 const stagingLoginEnabled = isStagingLoginEnabled(process.env, host);

 const c=copy[locale],m=messages[locale];
 return <AuthShell locale={locale} brandContent={<div className="login-brand-content"><LoginArt/><div className="login-brand-copy"><p className="login-eyebrow">{c.eyebrow}</p><p className="login-brand-headline">{c.headline}</p><p className="login-brand-description">{c.description}</p></div></div>}>
  <div className="login-preview">
   <Link href="/" className="login-home-link">{c.home}</Link>
   <div className="login-controls">
    <form action={setLocale}><div role="group" aria-label={m.language}><Button type="submit" name="locale" value="ar" lang="ar" aria-pressed={locale==="ar"} variant={locale==="ar"?"primary":"secondary"}>العربية</Button><Button type="submit" name="locale" value="en" lang="en" aria-pressed={locale==="en"} variant={locale==="en"?"primary":"secondary"}>English</Button></div></form>
    <form action={setTheme}><div role="group" aria-label={m.theme}>{(["auto","light","dark"] as const).map(value=><Button key={value} type="submit" name="theme" value={value} aria-pressed={theme===value} variant={theme===value?"primary":"secondary"}>{m[value]}</Button>)}</div></form>
   </div>
   <section className="login-panel" aria-labelledby="login-title">
    <header className="login-heading"><p className="u-cap">{c.intro}</p><h1 className="u-h1" id="login-title">{c.title}</h1></header>
    {stagingLoginEnabled ? (
     <div className="u-col" style={{display:"grid",gap:16}}>
      <div role="status" className="u-cap" style={{padding:"12px 16px",background:"var(--bg-subtle)",borderRadius:"12px",border:"1px solid var(--line)"}}>
       {locale==="ar" ? "وضع المعاينة والتحقق (Staging QA Login مفعّل)" : "Staging QA Login mode is active."}
      </div>
      <BrowserLoginForm locale={locale} />
      <div style={{display:"flex",gap:12,flexWrap:"wrap",justifyContent:"space-between",paddingTop:8,borderTop:"1px solid var(--line)"}}>
       <Link href="/register" className="u-btn s">{locale==="ar" ? "إنشاء حساب جديد" : "Create account"}</Link>
       <Link href="/forgot-password" className="u-btn s">{locale==="ar" ? "نسيت كلمة المرور؟" : "Forgot password?"}</Link>
      </div>
     </div>
    ) : (
     <>
      {/* Closed publication: never present a simulated credential form. */}
      <div className="login-closed" role="status">
       <span className="login-lock-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg></span>
       <div className="login-closed-copy"><strong>{c.closed}</strong><p>{c.note}</p></div>
      </div>
      <Link href="/programs" className="u-btn p">{c.programs}</Link>
      <Button disabled size="lg" variant="secondary">{c.title}</Button>
     </>
    )}
   </section>
  </div>
 </AuthShell>;
}
