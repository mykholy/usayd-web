import Link from "next/link";
import {prelaunchMetadata} from "@/lib/publication/seo";
import {notFound} from "next/navigation";
import {PublicShell} from "@/components/layout/shells";
import {PublicDisplaySettings} from "@/components/publication/display-settings";
import {TrackArt} from "@/components/publication/track-art";
import {LiveProgramDetailPanel} from "@/components/publication/live-program-detail-panel";
import {findPlannedProgram,plannedPrograms} from "@/lib/publication/planned-programs";
import {readDisplayPreferences} from "@/lib/preferences/server";
import "../../../styles/programs-preview.css";

const copy={
 ar:{home:"الرئيسية",programs:"البرامج",preview:"مسار تعليمي مخطّط له",focus:"محور التعلّم",journey:"كيف نخطط لرحلتك التعليمية؟",steps:[{title:"تحديد الهدف",detail:"تحديد احتياجات التعلّم والمستوى المناسب."},{title:"اختيار المسار",detail:"اختيار خطة تعليمية تناسب الهدف بعد اعتماد المناهج."},{title:"المتابعة والتطوير",detail:"متابعة التقدّم ومراجعة الخطة مع المعلم عند بدء الخدمة."}],closed:"التسجيل والحجز غير متاحين حاليًا.",note:"هذه نبذة تعريفية عن المسار. تفاصيل المناهج والأهلية والمعلمين والأسعار غير منشورة بعد.",back:"عرض جميع المسارات",other:"مسارات أخرى مخطّط لها"},
 en:{home:"Home",programs:"Programs",preview:"Planned learning track",focus:"Learning focus",journey:"How we plan your learning journey",steps:[{title:"Identify your goal",detail:"Identify learning needs and the appropriate level."},{title:"Choose a pathway",detail:"Choose a suitable learning plan after curriculum approval."},{title:"Follow up and develop",detail:"Review progress and the plan with a teacher when the service opens."}],closed:"Enrollment and booking are not available yet.",note:"This is an editorial overview of the track. Curricula, eligibility, teachers and prices are not published yet.",back:"View all tracks",other:"Other planned tracks"},
} as const;

export async function generateMetadata({params}:{params:Promise<{slug:string}>}){
 const [{slug},{locale}]=await Promise.all([params,readDisplayPreferences()]);
 const track=findPlannedProgram(locale,slug);
 // Never echo an arbitrary URL slug into metadata.
 return track?prelaunchMetadata(locale,{title:track.title,description:track.description}):prelaunchMetadata(locale);
}

export default async function ProgramDetail({params}:{params:Promise<{slug:string}>}){
 const [{slug},{locale,theme}]=await Promise.all([params,readDisplayPreferences()]);
 const track=findPlannedProgram(locale,slug);
 if(!track)notFound();
 const c=copy[locale];
 return <PublicShell locale={locale} preferences={<PublicDisplaySettings locale={locale} theme={theme}/>} links={[{href:"/",label:c.home},{href:"/programs",label:c.programs}]}>
  <div className="program-preview">
   <nav className="program-crumb" aria-label={locale==="ar"?"مسار التنقل":"Breadcrumb"}><Link href="/">{c.home}</Link><span aria-hidden="true">/</span><Link href="/programs">{c.programs}</Link><span aria-hidden="true">/</span><span aria-current="page">{track.title}</span></nav>
   <section className="program-hero" aria-labelledby="program-detail-title">
    <div className="program-hero-copy"><p className="program-eyebrow">{c.preview}</p><h1 id="program-detail-title">{track.title}</h1><p className="program-hero-line">{track.focus}</p><p>{track.description}</p></div>
    <TrackArt kind={track.key}/>
   </section>
   <section className="program-detail-layout" aria-labelledby="journey-title">
    <div className="program-section">
     <h2 id="journey-title" className="u-h2">{c.journey}</h2>
     <ol className="program-timeline">{c.steps.map((step,index)=><li key={step.title}><span className="program-timeline-number" aria-hidden="true">{String(index+1).padStart(2,"0")}</span><div><h3 className="u-h3">{step.title}</h3><p className="u-b">{step.detail}</p></div></li>)}</ol>
    </div>
    <aside className="program-detail-summary" aria-labelledby="closed-heading">
     <p className="program-focus"><span>{c.focus}</span>{track.focus}</p>
     <h2 className="u-h3" id="closed-heading">{c.closed}</h2>
     <p className="u-b">{c.note}</p><Link className="u-btn s" href="/programs">{c.back}</Link>
    </aside>
   </section>
   <LiveProgramDetailPanel slug={track.slug} locale={locale}/>
   <section className="program-section" aria-labelledby="other-tracks"><h2 className="u-h2" id="other-tracks">{c.other}</h2>
    <ul className="program-related">{plannedPrograms(locale).filter(other=>other.slug!==track.slug).map(other=><li key={other.key}><Link href={"/programs/"+other.slug}><TrackArt kind={other.key}/><span>{other.title}</span></Link></li>)}</ul>
   </section>
  </div>
 </PublicShell>;
}
