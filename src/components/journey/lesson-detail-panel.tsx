import type {Locale} from "../../lib/preferences/display";

type Lesson={title:string;teacherName:string;startsAtUtc:string;endsAtUtc:string;learnerTimezone:string;teacherTimezone:string;joinState:"closed"|"opens_later"|"available"|"ended"};
export type LessonDetailState={kind:"ready";lesson:Lesson}|{kind:"loading"|"empty"|"error"|"denied"|"offline"|"unavailable"};
const copy={
 ar:{title:"تفاصيل الحصة",teacher:"المعلم",yourTime:"موعدك",teacherTime:"توقيت المعلم",join:"دخول الحصة",closed:"الدخول غير متاح",opens_later:"الدخول متاح في الموعد المحدد",available:"موعد الدخول متاح؛ يلزم التحقق من الخادم",ended:"انتهت نافذة الدخول",loading:"جارٍ تحميل الحصة",empty:"لا توجد حصة",error:"تعذر تحميل الحصة",denied:"لا يمكنك عرض هذه البيانات",offline:"الاتصال غير متاح",unavailable:"الحصص غير متاحة حاليًا"},
 en:{title:"Lesson details",teacher:"Teacher",yourTime:"Your time",teacherTime:"Teacher time",join:"Join lesson",closed:"Join unavailable",opens_later:"Join opens at the scheduled time",available:"Join window open; server verification required",ended:"Join window ended",loading:"Loading lesson",empty:"No lesson",error:"Could not load lesson",denied:"You cannot view this information",offline:"Connection unavailable",unavailable:"Lessons are currently unavailable"}
} as const;

function intervalLabel(locale:Locale,zone:string,start:Date,end:Date){
 const format=new Intl.DateTimeFormat(locale,{timeZone:zone,year:"numeric",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"shortOffset"});
 return format.format(start)+" — "+format.format(end);
}

export function LessonDetailPanel({locale,state}:{locale:Locale;state:LessonDetailState}){
 const c=copy[locale];
 if(state.kind!=="ready")return <section className="u-card" aria-busy={state.kind==="loading"||undefined}><h2 className="u-h2">{c.title}</h2><p role={state.kind==="error"?"alert":"status"}>{c[state.kind]}</p>{state.kind==="loading"&&<div className="u-sk" aria-hidden="true"/>}</section>;
 const l=state.lesson;
 const start=new Date(l.startsAtUtc),end=new Date(l.endsAtUtc);
 let learnerTime:string,teacherTime:string;
 try{
  if(!l.startsAtUtc.endsWith("Z")||!l.endsAtUtc.endsWith("Z")||!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||start>=end||!["closed","opens_later","available","ended"].includes(l.joinState))throw Error("Invalid lesson");
  learnerTime=intervalLabel(locale,l.learnerTimezone,start,end);teacherTime=intervalLabel(locale,l.teacherTimezone,start,end);
 }catch{return <LessonDetailPanel locale={locale} state={{kind:"error"}}/>;}
 return <section className="u-card feat" style={{overflowWrap:"anywhere"}}>
  <div className="u-between"><h2 className="u-h2">{c.title}</h2><span className="u-ico" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4"/></svg></span></div>
  <p className="u-h3">{l.title}</p><p className="u-cap">{c.teacher}: {l.teacherName}</p>
  <dl className="u-col" style={{margin:0,gap:8}}><dt className="u-cap">{c.yourTime} · <bdi>{l.learnerTimezone}</bdi></dt><dd style={{margin:0}}><bdi>{learnerTime}</bdi></dd><dt className="u-cap">{c.teacherTime} · <bdi>{l.teacherTimezone}</bdi></dt><dd style={{margin:0}}><bdi>{teacherTime}</bdi></dd></dl>
  <p className="u-cap" role="status">{c[l.joinState]}</p>
  <button className="u-btn s" type="button" disabled aria-disabled="true">{c.join}</button>
 </section>;
}
