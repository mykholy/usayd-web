import type {ReactNode} from "react";
import type {Locale} from "../../lib/preferences/display";

type Option={value:string;label:string};
type Passage={id:string;label:string;rating?:string};
const copy={
 ar:{title:"تقرير الحصة",attendance:"حالة الحضور",choose:"اختر",note:"ملاحظة للمتعلم",homework:"واجب الحصة القادمة",rating:"التقييم",passages:"المقاطع",locked:"حفظ التقرير ونشره يتطلبان اتصالًا معتمدًا بالخادم.",save:"حفظ المسودة",publish:"نشر التقرير",empty:"لا توجد مقاطع معتمدة للتقييم."},
 en:{title:"Lesson report",attendance:"Attendance outcome",choose:"Choose",note:"Note to learner",homework:"Tasks until next lesson",rating:"Rating",passages:"Passages",locked:"Saving and publishing require an approved server connection.",save:"Save draft",publish:"Publish report",empty:"No approved passages to assess."}
} as const;

// Form fragment only. The future authorized server form owns submission and mapping.
export function LessonReportFields({locale,attendanceOptions,ratingOptions,passages,editable=false,defaultAttendance="",defaultNote="",defaultHomework="",statusMessage,actions}:{locale:Locale;attendanceOptions:readonly Option[];ratingOptions:readonly Option[];passages:readonly Passage[];editable?:boolean;defaultAttendance?:string;defaultNote?:string;defaultHomework?:string;statusMessage?:string;actions?:ReactNode}){
 const c=copy[locale];
 return <section className="u-card" style={{overflowWrap:"anywhere"}}>
  <h2 className="u-h2">{c.title}</h2>
  <fieldset disabled={!editable} className="u-col" style={{border:0,padding:0,margin:0,minInlineSize:0}}>
   <legend className="u-sr">{c.title}</legend>
   <label className="u-field">{c.attendance}<select className="u-input" name="attendance" defaultValue={defaultAttendance} required><option value="" disabled>{c.choose}</option>{attendanceOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
   <h3 className="u-h3">{c.passages}</h3>
   {passages.length===0?<p className="u-cap">{c.empty}</p>:<ul className="u-col" style={{listStyle:"none",padding:0,margin:0}}>{passages.map(p=><li key={p.id} className="u-card"><label className="u-field">{p.label} · {c.rating}<select className="u-input" name={"rating:"+p.id} defaultValue={p.rating??""}><option value="">{c.choose}</option>{ratingOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label></li>)}</ul>}
   <label className="u-field">{c.note}<textarea className="u-input" name="note" rows={3} defaultValue={defaultNote} required/></label>
   <label className="u-field">{c.homework}<textarea className="u-input" name="homework" rows={3} defaultValue={defaultHomework} required/></label>
  </fieldset>
  <p className="u-cap" role="status">{statusMessage??c.locked}</p>
  {actions??<div className="u-row"><button type="button" className="u-btn s" disabled>{c.save}</button><button type="button" className="u-btn p" disabled>{c.publish}</button></div>}
 </section>;
}
