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
  tracks:[
   {title:"حفظ القرآن الكريم",description:"مسار للحفظ والمراجعة المنتظمة."},
   {title:"تصحيح التلاوة والتجويد",description:"مسار لتحسين القراءة وتطبيق أحكام التجويد."},
   {title:"تعليم اللغة العربية",description:"مسار لفهم اللغة وتنمية مهارات القراءة."}
  ],
  journey:"كيف نخطط لتجربة التعلّم؟",
  steps:["تحديد المستوى والهدف","اختيار برنامج مناسب","المتابعة مع المعلم"],
  note:"هذه نبذة عن البرامج المخطط لها. الحجز والاشتراك واختيار المعلم غير متاحين الآن.",
 },
 en:{
  eyebrow:"Online Quran academy",
  headline:"Your Quran journey starts with one step",
  description:"We are preparing a learning experience for Quran memorization, recitation and Arabic language.",
  programs:"Programs we are preparing",
  tracks:[
   {title:"Quran memorization",description:"A track for memorization and regular revision."},
   {title:"Recitation and Tajweed",description:"A track for improving recitation and applying Tajweed rules."},
   {title:"Arabic language",description:"A track for understanding Arabic and developing reading skills."}
  ],
  journey:"How we plan the learning experience",
  steps:["Identify your level and goals","Choose a suitable program","Follow up with a teacher"],
  note:"This is an overview of planned programs. Booking, enrollment and teacher selection are not available yet.",
 }
} as const;

export default async function Home(){
 const {locale,theme}=await readDisplayPreferences();
 const text=messages[locale],content=copy[locale];
 return <main className="prelaunch-home">
  <section className="prelaunch-hero" aria-labelledby="academy-title">
   <div className="prelaunch-intro">
    <p className="prelaunch-eyebrow">{content.eyebrow}</p>
    <h1 id="academy-title" className="u-h1">{text.title}</h1>
    <p className="prelaunch-headline">{content.headline}</p>
    <p className="u-b">{content.description}</p>
    <p className="prelaunch-status">{text.closed}</p>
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
  <section className="prelaunch-section" aria-labelledby="planned-programs"><h2 id="planned-programs" className="u-h2">{content.programs}</h2><ul className="prelaunch-programs">{content.tracks.map((track,i)=><li key={track.title}><span className="prelaunch-number" aria-hidden="true">{String(i+1).padStart(2,"0")}</span><h3 className="u-t">{track.title}</h3><p className="u-b">{track.description}</p></li>)}</ul></section>
  <section className="prelaunch-section" aria-labelledby="planned-journey"><h2 id="planned-journey" className="u-h2">{content.journey}</h2><ol className="prelaunch-steps">{content.steps.map(step=><li key={step}>{step}</li>)}</ol><p className="u-b">{content.note}</p></section>
 </main>;
}
