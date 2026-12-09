import type {Locale} from "../../lib/preferences/display";

type Entry={id:string;title:string;startsAtUtc:string;endsAtUtc:string;status:"upcoming"|"completed"|"cancelled"};
type State={kind:"ready";entries:readonly Entry[];timezone:string}|{kind:"loading"|"empty"|"error"|"denied"|"offline"|"unavailable"};
const copy={
 ar:{title:"حصصي ومواعيدي",loading:"جارٍ تحميل الحصص",empty:"لا حصص في هذه الفترة",error:"تعذر تحميل الحصص",denied:"لا يمكنك عرض هذه البيانات",offline:"الاتصال غير متاح",unavailable:"المواعيد غير متاحة حاليًا",upcoming:"قادمة",completed:"مكتملة",cancelled:"ملغاة"},
 en:{title:"My lessons & schedule",loading:"Loading lessons",empty:"No lessons in this range",error:"Could not load lessons",denied:"You cannot view this information",offline:"Connection unavailable",unavailable:"Schedules are currently unavailable",upcoming:"Upcoming",completed:"Completed",cancelled:"Cancelled"}
} as const;
export function LessonAgenda({locale,state}:{locale:Locale;state:State}){
 const c=copy[locale];
 if(state.kind!=="ready")return <section className="u-card" aria-busy={state.kind==="loading"||undefined}><h2 className="u-h2">{c.title}</h2><p role={state.kind==="error"?"alert":"status"}>{c[state.kind]}</p>{state.kind==="loading"&&<div className="u-sk" aria-hidden="true"/>}</section>;
 let formatted:{entry:Entry;start:number;label:string}[];
 try{
  const format=new Intl.DateTimeFormat(locale,{timeZone:state.timezone,weekday:"short",year:"numeric",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"shortOffset"});
  const ids=new Set<string>();
  formatted=state.entries.map(entry=>{
   const start=Date.parse(entry.startsAtUtc),end=Date.parse(entry.endsAtUtc);
   if(!entry.id||ids.has(entry.id)||!entry.startsAtUtc.endsWith("Z")||!entry.endsAtUtc.endsWith("Z")||!Number.isFinite(start)||!Number.isFinite(end)||start>=end||!["upcoming","completed","cancelled"].includes(entry.status))throw Error("Invalid schedule");
   ids.add(entry.id);
   return {entry,start,label:format.format(start)+" — "+format.format(end)};
  }).sort((a,b)=>a.start-b.start);
 }catch{return <LessonAgenda locale={locale} state={{kind:"error"}}/>;}
 if(!formatted.length)return <LessonAgenda locale={locale} state={{kind:"empty"}}/>;
 return <section className="u-card" style={{overflowWrap:"anywhere"}}>
  <div className="u-between"><h2 className="u-h2">{c.title}</h2><span className="u-chip brand"><bdi>{state.timezone}</bdi></span></div>
  <ol className="u-col" style={{listStyle:"none",padding:0,margin:0}}>
   {formatted.map(({entry,label})=><li className="u-card feat" key={entry.id}><div className="u-between"><h3 className="u-h3">{entry.title}</h3><span className={"u-chip "+(entry.status==="completed"?"ok":entry.status==="cancelled"?"err":"info")}>{c[entry.status]}</span></div><p className="u-bs" style={{margin:0}}><bdi>{label}</bdi></p></li>)}
  </ol>
 </section>;
}
