import type {Locale} from "../../lib/preferences/display";

type PublishedReport={teacherNote:string;coverage:readonly {id:string;label:string;rating:string}[];homework:readonly {id:string;label:string}[]};
export type LearnerReportState={kind:"published";report:PublishedReport}|{kind:"awaiting"|"loading"|"denied"|"offline"|"error"|"unavailable"};
const copy={
 ar:{title:"تقرير الحصة",approved:"معتمد من المعلم",coverage:"ما تمت مراجعته",note:"ملاحظات المعلم",homework:"مهام الحصة القادمة",awaiting:"التقرير قيد المراجعة الأكاديمية",loading:"جارٍ تحميل التقرير",denied:"لا يمكنك عرض هذه البيانات",offline:"الاتصال غير متاح",error:"تعذر تحميل التقرير",unavailable:"التقارير غير متاحة حاليًا",empty:"لا توجد عناصر لعرضها"},
 en:{title:"Lesson report",approved:"Approved by teacher",coverage:"What we covered",note:"Teacher notes",homework:"Your next tasks",awaiting:"Report awaiting teacher approval",loading:"Loading report",denied:"You cannot view this information",offline:"Connection unavailable",error:"Could not load report",unavailable:"Reports are currently unavailable",empty:"Nothing here yet"}
} as const;

export function LearnerReport({locale,state}:{locale:Locale;state:LearnerReportState}){
 const c=copy[locale];
 if(state.kind!=="published")return <section className="u-card" aria-busy={state.kind==="loading"||undefined}><h2 className="u-h2">{c.title}</h2><p role={state.kind==="error"?"alert":"status"}>{c[state.kind]}</p>{state.kind==="loading"&&<div className="u-sk" aria-hidden="true"/>}</section>;
 const r=state.report;
 return <section className="u-card" style={{overflowWrap:"anywhere"}}>
  <div className="u-between"><h2 className="u-h2">{c.title}</h2><span className="u-chip ok">{c.approved}</span></div>
  <div className="u-split">
   <div className="u-col">
    <h3 className="u-h3">{c.coverage}</h3>
    {r.coverage.length?<ul className="u-list" style={{margin:0,padding:0,listStyle:"none"}}>{r.coverage.map(item=><li className="u-li u-between" key={item.id}><span>{item.label}</span><span className="u-cap">{item.rating}</span></li>)}</ul>:<p>{c.empty}</p>}
    <h3 className="u-h3">{c.note}</h3><p dir="auto" style={{whiteSpace:"pre-wrap",margin:0}}>{r.teacherNote}</p>
   </div>
   <div className="u-card feat"><h3 className="u-h3">{c.homework}</h3>{r.homework.length?<ul style={{paddingInlineStart:20,margin:0}}>{r.homework.map(item=><li key={item.id}>{item.label}</li>)}</ul>:<p>{c.empty}</p>}</div>
  </div>
 </section>;
}
