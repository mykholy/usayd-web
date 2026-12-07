import Link from "next/link";
import {PublicShell} from "@/components/layout/shells";
import {plannedPrograms} from "@/lib/publication/planned-programs";
import {readDisplayPreferences} from "@/lib/preferences/server";
import "../../styles/programs-preview.css";

const copy={
 ar:{home:"الرئيسية",title:"البرامج",eyebrow:"مسارات التعلّم",headline:"لكل رحلة بداية، ولكل هدف مسار.",description:"تعرّف على المسارات التي نعمل على تجهيزها في أكاديمية أُسَيْد.",planned:"مسارات مخطّط لها",focus:"محور التعلّم",availability:"الكتالوج والحجز غير متاحين حاليًا.",note:"هذه نبذة تعريفية وليست قائمة برامج متاحة للتسجيل. ستظهر تفاصيل المستويات والمعلمين والباقات بعد اعتماد الكتالوج.",back:"العودة للرئيسية"},
 en:{home:"Home",title:"Programs",eyebrow:"Learning pathways",headline:"Every journey begins with a purpose.",description:"Explore the learning tracks we are preparing at Usayd Academy.",planned:"Planned learning tracks",focus:"Learning focus",availability:"The catalogue and booking are not available yet.",note:"This is an editorial preview, not a list of programs open for enrollment. Levels, teachers and packages will appear after catalogue approval.",back:"Back to home"},
} as const;

function TrackArt({kind}:{kind:string}){
 return <svg viewBox="0 0 320 180" aria-hidden="true" focusable="false" className="program-art">
  <path d="M66 180V112a94 94 0 0 1 188 0v68" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="1.5"/>
  <path d="M87 180v-63a73 73 0 0 1 146 0v63" fill="none" stroke="currentColor" strokeOpacity=".4" strokeWidth="1.5"/>
  <circle cx="160" cy="74" r="37" fill="currentColor" opacity=".08"/>
  {kind==="quran_memorization"?<g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M160 140c-20-17-47-21-68-16V78c25-5 48 2 68 17 20-15 43-22 68-17v46c-21-5-48-1-68 16Z"/><path d="M160 95v45M104 90c16-2 31 2 44 10m24 0c13-8 28-12 44-10"/></g>:kind==="tajweed"?<g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="160" cy="108" r="43"/><path d="M121 108h12l8-18 11 37 12-44 10 32 8-7h17"/></g>:<g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="108" y="78" width="104" height="66" rx="14"/><path d="M124 99h49m-49 17h72m-72 12h38M185 99h11"/></g>}
  <path d="M160 19v14m-7-7h14M63 48v8m-4-4h8m190-4v8m-4-4h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
 </svg>;
}

export default async function ProgramsPage(){
 const {locale}=await readDisplayPreferences();
 const c=copy[locale];
 return <PublicShell locale={locale} links={[{href:"/",label:c.home},{href:"/programs",label:c.title,current:true}]}>
  <div className="program-preview">
   <nav className="program-crumb" aria-label={locale==="ar"?"مسار التنقل":"Breadcrumb"}><Link href="/">{c.home}</Link><span aria-hidden="true">/</span><span aria-current="page">{c.title}</span></nav>
   <section className="program-hero" aria-labelledby="program-heading">
    <div className="program-hero-copy"><p className="program-eyebrow">{c.eyebrow}</p><h1 id="program-heading">{c.title}</h1><p className="program-hero-line">{c.headline}</p><p>{c.description}</p></div>
    <TrackArt kind="quran_memorization"/>
   </section>
   <section aria-labelledby="planned-tracks" className="program-section">
    <h2 id="planned-tracks" className="u-h2">{c.planned}</h2>
    <ul className="program-grid">{plannedPrograms(locale).map(track=><li key={track.key} className="program-card">
     <div className={"program-visual program-visual--"+track.key}><TrackArt kind={track.key}/><span className="program-number" aria-hidden="true">{track.number}</span></div>
     <div className="program-card-content"><h3 className="u-h3">{track.title}</h3><p className="u-b">{track.description}</p><p className="program-focus"><span>{c.focus}</span>{track.focus}</p></div>
    </li>)}</ul>
   </section>
   <section className="program-availability" aria-labelledby="availability-title"><div><h2 className="u-h3" id="availability-title">{c.availability}</h2><p className="u-b">{c.note}</p></div><Link href="/" className="u-btn s">{c.back}</Link></section>
  </div>
 </PublicShell>;
}
