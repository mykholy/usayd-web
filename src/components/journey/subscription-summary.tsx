import type {Locale} from "../../lib/preferences/display";

type SubscriptionStatus="pending_payment"|"active"|"renewal_due"|"suspended"|"refund_pending"|"partially_refunded"|"refunded"|"expired"|"cancelled";
type Summary={planName:string;status:SubscriptionStatus;creditsRemaining:number;creditsTotal:number};
export type SubscriptionSummaryState={kind:"ready";summary:Summary}|{kind:"loading"|"empty"|"error"|"denied"|"offline"|"unavailable"};
const copy={
 ar:{title:"اشتراكي",remaining:"الحصص المتبقية",total:"من إجمالي",loading:"جارٍ تحميل الاشتراك",empty:"لا يوجد اشتراك لعرضه",error:"تعذر تحميل الاشتراك",denied:"لا يمكنك عرض هذه البيانات",offline:"الاتصال غير متاح",unavailable:"الاشتراك غير متاح حاليًا",status:{pending_payment:"بانتظار تأكيد الدفع",active:"نشط",renewal_due:"حان موعد التجديد",suspended:"موقوف",refund_pending:"الاسترداد قيد المعالجة",partially_refunded:"استرداد جزئي",refunded:"مسترد",expired:"منتهي",cancelled:"ملغى"}},
 en:{title:"My subscription",remaining:"Lessons remaining",total:"of total",loading:"Loading subscription",empty:"No subscription to display",error:"Could not load subscription",denied:"You cannot view this information",offline:"Connection unavailable",unavailable:"Subscriptions are currently unavailable",status:{pending_payment:"Awaiting payment confirmation",active:"Active",renewal_due:"Renewal due",suspended:"Suspended",refund_pending:"Refund pending",partially_refunded:"Partially refunded",refunded:"Refunded",expired:"Expired",cancelled:"Cancelled"}}
} as const;

export function SubscriptionSummary({locale,state}:{locale:Locale;state:SubscriptionSummaryState}){
 const c=copy[locale];
 if(state.kind!=="ready")return <section className="u-card u-state" aria-busy={state.kind==="loading"||undefined}><h2 className="u-h2">{c.title}</h2><p role={state.kind==="error"?"alert":"status"}>{c[state.kind]}</p>{state.kind==="loading"&&<div className="u-sk" aria-hidden="true"/>}</section>;
 const s=state.summary;
 if(!Object.hasOwn(c.status,s.status)||!Number.isSafeInteger(s.creditsRemaining)||!Number.isSafeInteger(s.creditsTotal)||s.creditsRemaining<0||s.creditsTotal<0||s.creditsRemaining>s.creditsTotal||!s.planName.trim())return <SubscriptionSummary locale={locale} state={{kind:"error"}}/>;
 const format=new Intl.NumberFormat(locale);
 return <section className="u-card feat" style={{overflowWrap:"anywhere"}}>
  <div className="u-between"><h2 className="u-h2">{c.title}</h2><span className={"u-chip "+(s.status==="active"?"ok":s.status==="pending_payment"?"warn":"info")}>{c.status[s.status]}</span></div>
  <p className="u-h3">{s.planName}</p>
  <div className="u-col" style={{gap:6}}>
   <p className="u-cap">{c.remaining}</p>
   <p className="u-t"><bdi className="u-num">{format.format(s.creditsRemaining)}</bdi> {c.total} <bdi>{format.format(s.creditsTotal)}</bdi></p>
   {s.creditsTotal>0&&<progress style={{inlineSize:"100%",accentColor:"var(--tx-accent)",blockSize:12}} aria-label={c.remaining} value={s.creditsRemaining} max={s.creditsTotal}/>}
  </div>
 </section>;
}
