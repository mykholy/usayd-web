import Link from "next/link";
import {prelaunchMetadata} from "@/lib/publication/seo";
import {PublicShell} from "@/components/layout/shells";
import {PublicDisplaySettings} from "@/components/publication/display-settings";
import {plannedPrograms} from "@/lib/publication/planned-programs";
import {TrackArt} from "@/components/publication/track-art";
import {LiveCatalogStrip} from "@/components/publication/live-catalog-strip";
import {readDisplayPreferences} from "@/lib/preferences/server";
import "../../styles/programs-preview.css";

const copy={
 ar:{home:"الرئيسية",title:"البرامج",eyebrow:"مسارات التعلّم",headline:"لكل رحلة بداية، ولكل هدف مسار.",description:"تعرّف على المسارات التي نعمل على تجهيزها في أكاديمية أُسَيْد.",planned:"مسارات مخطّط لها",focus:"محور التعلّم",availability:"الكتالوج والحجز غير متاحين حاليًا.",note:"هذه نبذة تعريفية وليست قائمة برامج متاحة للتسجيل. ستظهر تفاصيل المستويات والمعلمين والباقات بعد اعتماد الكتالوج.",back:"العودة للرئيسية"},
 en:{home:"Home",title:"Programs",eyebrow:"Learning pathways",headline:"Every journey begins with a purpose.",description:"Explore the learning tracks we are preparing at Usayd Academy.",planned:"Planned learning tracks",focus:"Learning focus",availability:"The catalogue and booking are not available yet.",note:"This is an editorial preview, not a list of programs open for enrollment. Levels, teachers and packages will appear after catalogue approval.",back:"Back to home"},
} as const;

export async function generateMetadata(){
 const {locale}=await readDisplayPreferences();
 return prelaunchMetadata(locale,{title:copy[locale].title,description:copy[locale].description});
}

export default async function ProgramsPage(){
 const {locale,theme}=await readDisplayPreferences();
 const c=copy[locale];
 return <PublicShell locale={locale} preferences={<PublicDisplaySettings locale={locale} theme={theme}/>} links={[{href:"/",label:c.home},{href:"/programs",label:c.title,current:true}]}>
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
     <div className="program-card-content"><h3 className="u-h3">{track.title}</h3><p className="u-b">{track.description}</p><p className="program-focus"><span>{c.focus}</span>{track.focus}</p><Link className="u-btn s program-detail-link" href={"/programs/"+track.slug} aria-label={(locale==="ar"?"تفاصيل المسار: ":"Explore track: ")+track.title}>{locale==="ar"?"تفاصيل المسار":"Explore track"}</Link></div>
    </li>)}</ul>
   </section>
   <LiveCatalogStrip locale={locale}/>
   <section className="program-availability" aria-labelledby="availability-title"><div><h2 className="u-h3" id="availability-title">{c.availability}</h2><p className="u-b">{c.note}</p></div><Link href="/" className="u-btn s">{c.back}</Link></section>
  </div>
 </PublicShell>;
}
