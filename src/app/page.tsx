import Link from "next/link";
import {headers} from "next/headers";
import {PublicShell} from "@/components/layout/shells";
import {TrackArt} from "@/components/publication/track-art";
import {plannedPrograms} from "@/lib/publication/planned-programs";
import {isStagingLoginEnabled} from "@/lib/publication/staging-auth";
import {Card,Button} from "@/components/ui/primitives";
import {messages} from "@/lib/preferences/display";
import {readDisplayPreferences} from "@/lib/preferences/server";
import {setLocale,setTheme} from "./display-actions";
import "../styles/prelaunch-home.css";

const copy={
 ar:{
  eyebrow:"أكاديمية لتحفيظ القرآن · أونلاين",
  headline:"رحلتك مع القرآن تبدأ بخطوة",
  description:"نتجهز لتقديم تجربة تعليمية تجمع بين حفظ القرآن الكريم وتصحيح التلاوة وتعلّم اللغة العربية.",
  programs:"البرامج التي نعمل على تجهيزها",
  journey:"كيف نخطط لتجربة التعلّم؟",
  steps:["تحديد المستوى والهدف","اختيار برنامج مناسب","المتابعة مع المعلم"],
  sectionIntro:"ثلاثة مسارات تعليمية، لكل منها هدف واضح.",
  detail:"تفاصيل المسار",
  stepDetails:["نخطط لتقييم احتياجات المتعلم وتحديد نقطة البداية.","نجهز مسارات مختلفة للحفظ والتلاوة واللغة العربية.","نعمل على تجهيز متابعة التعلّم والمراجعة مع المعلم."],
  faq:"الأسئلة الشائعة",
  questions:[["هل يمكن التسجيل الآن؟","التسجيل والحجز غير متاحين حاليًا."],["ما المسارات المخطّط لها؟","حفظ القرآن الكريم، وتصحيح التلاوة والتجويد، وتعليم اللغة العربية."],["هل تم نشر الباقات والأسعار؟","لم تُنشر الباقات والأسعار بعد. ستظهر بعد اعتماد الكتالوج."]],
  note:"هذه نبذة عن البرامج المخطط لها. الحجز والاشتراك واختيار المعلم غير متاحين الآن.",
 },
 en:{
  eyebrow:"Online Quran academy",
  headline:"Your Quran journey starts with one step",
  description:"We are preparing a learning experience for Quran memorization, recitation and Arabic language.",
  programs:"Programs we are preparing",
  journey:"How we plan the learning experience",
  steps:["Identify your level and goals","Choose a suitable program","Follow up with a teacher"],
  sectionIntro:"Three planned learning tracks, each with a clear purpose.",
  detail:"Explore track",
  stepDetails:["We plan to assess learning needs and identify a starting point.","We are preparing distinct tracks for memorization, recitation and Arabic.","We are preparing teacher-led review and progress follow-up."],
  faq:"Frequently asked questions",
  questions:[["Can I enroll now?","Enrollment and booking are currently unavailable."],["Which tracks are planned?","Quran memorization, recitation and Tajweed, and Arabic language."],["Have packages and prices been published?","Packages and prices are not published yet. They will appear after catalogue approval."]],
  note:"This is an overview of planned programs. Booking, enrollment and teacher selection are not available yet.",
 }
} as const;

export default async function Home(){
 const {locale,theme}=await readDisplayPreferences();
 const headerList = await headers();
 const host = headerList.get("host") ?? "";
 const stagingAuthEnabled = isStagingLoginEnabled(process.env, host);
 const text=messages[locale],content=copy[locale];
 return <PublicShell locale={locale} mainClassName="prelaunch-home" links={[
  {href:"/",label:locale==="ar"?"الرئيسية":"Home",current:true},
  {href:"/programs",label:locale==="ar"?"البرامج":"Programs"},
  ...(stagingAuthEnabled ? [
   {href:"/login",label:locale==="ar"?"تسجيل الدخول":"Sign in"},
   {href:"/register",label:locale==="ar"?"إنشاء حساب":"Register"},
  ] : []),
 ]}>
  <section className="prelaunch-hero" aria-labelledby="academy-title">
   <div className="prelaunch-intro">
    <p className="prelaunch-eyebrow">{content.eyebrow}</p>
    <h1 id="academy-title" className="u-h1">{text.title}</h1>
    <p className="prelaunch-headline">{content.headline}</p>
    <p className="u-b">{content.description}</p>
    <div className="prelaunch-hero-actions">
     <Link href="/programs" className="u-btn a lg">{locale==="ar"?"استكشف المسارات المخطط لها":"Explore planned tracks"}</Link>
     {stagingAuthEnabled && <>
      <Link href="/login" className="u-btn p lg">{locale==="ar"?"تسجيل الدخول":"Sign in"}</Link>
      <Link href="/register" className="u-btn s lg">{locale==="ar"?"إنشاء حساب جديد":"Create account"}</Link>
     </>}
    </div>
    <p className="prelaunch-status">{stagingAuthEnabled ? (locale==="ar"?"وضع التحقق (Staging) مفعّل — التسجيل وتسجيل الدخول متاحان للاختبار.":"Staging verification mode — registration and sign-in are open for testing.") : text.closed}</p>
   </div>
   <svg className="prelaunch-art" viewBox="0 0 320 320" aria-hidden="true" focusable="false">
    <path d="M28 300V150a132 132 0 0 1 264 0v150" fill="#17363B" stroke="#E8B04B" strokeWidth="2"/>
    <path d="M56 300V153a104 104 0 0 1 208 0v147" fill="none" stroke="#E8B04B" strokeOpacity=".45"/>
    <circle cx="160" cy="111" r="32" fill="#E8B04B" opacity=".18"/>
    <path d="M160 227c-31-26-65-32-93-25v-64c31-5 64 5 93 30 29-25 62-35 93-30v64c-28-7-62-1-93 25Z" fill="#F3EBDA"/>
    <path d="M160 168v59M80 158c23-1 45 5 64 19m32 0c19-14 41-20 64-19" fill="none" stroke="#8A5F12" strokeWidth="3" strokeLinecap="round"/>
    <path d="M160 62v12m-6-6h12M108 100v8m-4-4h8m108-4v8m-4-4h8" stroke="#E8B04B" strokeWidth="2" strokeLinecap="round"/>
   </svg>
  </section>
  <Card className="prelaunch-preferences">
   <form action={setLocale} className="u-col"><p className="u-t" id="language-label">{text.language}</p><div className="u-row preference-options" role="group" aria-labelledby="language-label"><Button type="submit" name="locale" value="ar" lang="ar" aria-pressed={locale==="ar"} variant={locale==="ar"?"primary":"secondary"}>العربية</Button><Button type="submit" name="locale" value="en" lang="en" aria-pressed={locale==="en"} variant={locale==="en"?"primary":"secondary"}>English</Button></div></form>
   <form action={setTheme} className="u-col"><p className="u-t" id="theme-label">{text.theme}</p><div className="u-row preference-options" role="group" aria-labelledby="theme-label">{(["auto","light","dark"] as const).map(value=><Button key={value} type="submit" name="theme" value={value} aria-pressed={theme===value} variant={theme===value?"primary":"secondary"}>{text[value]}</Button>)}</div></form>
  </Card>
  <section className="prelaunch-section" aria-labelledby="planned-programs">
   <div className="prelaunch-section-heading"><h2 id="planned-programs" className="u-h2">{content.programs}</h2><p className="u-b">{content.sectionIntro}</p></div>
   <ul className="prelaunch-programs">{plannedPrograms(locale).map(track=><li key={track.key}>
    <div className={"prelaunch-track-art prelaunch-track-art--"+track.key}><TrackArt kind={track.key}/><span className="prelaunch-number" aria-hidden="true">{track.number}</span></div>
    <div className="prelaunch-track-copy"><h3 className="u-h3">{track.title}</h3><p className="u-b">{track.description}</p><Link className="u-btn s prelaunch-track-link" href={"/programs/"+track.slug} aria-label={content.detail+": "+track.title}>{content.detail}</Link></div>
   </li>)}</ul>
  </section>
  <section className="prelaunch-section prelaunch-journey" aria-labelledby="planned-journey">
   <h2 id="planned-journey" className="u-h2">{content.journey}</h2>
   <ol className="prelaunch-steps">{content.steps.map((step,i)=><li key={step}><span aria-hidden="true" className="prelaunch-step-index">{String(i+1).padStart(2,"0")}</span><h3 className="u-h3">{step}</h3><p className="u-b">{content.stepDetails[i]}</p></li>)}</ol>
   <p className="u-b">{content.note}</p>
  </section>
  <section className="prelaunch-section" aria-labelledby="prelaunch-faq"><h2 className="u-h2" id="prelaunch-faq">{content.faq}</h2>
   <div className="prelaunch-faq">{content.questions.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
  </section>
  <section className="prelaunch-final" aria-label={locale==="ar"?"حالة الدخول":"Sign-in availability"}>
   <p className="u-b">{stagingAuthEnabled ? (locale==="ar"?"يمكنك الدخول أو إنشاء حساب للاختبار على بيئة Staging.":"Sign in or create an account to test on staging.") : content.note}</p>
   {stagingAuthEnabled ? (
    <div style={{display:"flex",gap:12,flexWrap:"wrap",justifyContent:"center"}}>
     <Link href="/login" className="u-btn p">{locale==="ar"?"تسجيل الدخول":"Sign in"}</Link>
     <Link href="/register" className="u-btn s">{locale==="ar"?"إنشاء حساب جديد":"Create account"}</Link>
    </div>
   ) : (
    <Link href="/login" className="u-btn s">{locale==="ar"?"تسجيل الدخول — غير متاح حاليًا":"Sign in — currently unavailable"}</Link>
   )}
  </section>
 </PublicShell>;
}
