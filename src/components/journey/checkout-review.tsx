import type {Locale} from "../../lib/preferences/display";

type Quote={plan:string;merchant:string;currency:string;original:string;discount:string;tax:string;total:string;expiresAtUtc:string;status:"valid"|"expired"|"invalid"};
type State={kind:"ready";quote:Quote}|{kind:"loading"|"empty"|"error"|"denied"|"offline"|"unavailable"};
const copy={
 ar:{title:"مراجعة الاشتراك",original:"السعر",discount:"الخصم",tax:"الضريبة",total:"الإجمالي",merchant:"الجهة المحصلة",expiry:"صالح حتى (UTC)",pay:"الدفع بأمان",valid:"الدفع يتطلب الاتصال المعتمد",expired:"انتهت صلاحية عرض السعر",invalid:"عرض السعر غير صالح",loading:"جارٍ تحميل عرض السعر",empty:"لا يوجد عرض سعر",error:"تعذر تحميل عرض السعر",denied:"لا يمكنك عرض هذه البيانات",offline:"الاتصال غير متاح",unavailable:"الدفع غير متاح حاليًا"},
 en:{title:"Review subscription",original:"Price",discount:"Discount",tax:"Tax",total:"Total",merchant:"Merchant",expiry:"Valid until (UTC)",pay:"Pay securely",valid:"Payment requires an approved connection",expired:"Quote expired",invalid:"Quote invalid",loading:"Loading quote",empty:"No quote available",error:"Could not load quote",denied:"You cannot view this information",offline:"Connection unavailable",unavailable:"Payment currently unavailable"}
} as const;
// Match the producer QuoteBreakdown invariant without rounding or recalculating the charge.
function consistentAmounts(q:Quote):boolean {
 const values=[q.original,q.discount,q.tax,q.total];
 if(!values.every(v=>typeof v==="string"&&/^(0|[1-9][0-9]{0,17})(\.[0-9]{1,4})?$/.test(v)))return false;
 const scaled=values.map(v=>{
  const [whole,fraction=""]=v.split(".");
  return BigInt(whole)*BigInt(10000)+BigInt(fraction.padEnd(4,"0"));
 });
 const [original,discount,tax,total]=scaled;
 return discount<=original&&original-discount+tax===total;
}
// Reject normalized impossible dates (e.g. February 30) instead of displaying a different expiry.
function canonicalUtcInstant(value:string):boolean {
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/.test(value))return false;
 const instant=new Date(value);
 return Number.isFinite(instant.getTime())&&instant.toISOString().slice(0,19)===value.slice(0,19);
}
export function CheckoutReview({locale,state}:{locale:Locale;state:State}){
 const c=copy[locale];
 if(state.kind!=="ready")return <section className="u-card" aria-busy={state.kind==="loading"||undefined}><h2 className="u-h2">{c.title}</h2><p role={state.kind==="error"?"alert":"status"}>{c[state.kind]}</p>{state.kind==="loading"&&<div className="u-sk" aria-hidden="true"/>}</section>;
 const q=state.quote;
 // Canonical decimal strings are mapped from trusted server minor units by the future adapter; no float conversion.
 if(!/^[A-Z]{3}$/.test(q.currency)||!consistentAmounts(q)||!q.merchant.trim()||!q.plan.trim()||!canonicalUtcInstant(q.expiresAtUtc)||!["valid","expired","invalid"].includes(q.status))return <CheckoutReview locale={locale} state={{kind:"error"}}/>;
 const expiry=new Intl.DateTimeFormat(locale,{timeZone:"UTC",dateStyle:"medium",timeStyle:"short"}).format(new Date(q.expiresAtUtc));
 return <section className="u-card feat" style={{overflowWrap:"anywhere"}}>
  <h2 className="u-h2">{c.title}</h2><p className="u-h3">{q.plan}</p>
  <div className="u-card"><p className="u-cap">{c.total}</p><p className="u-num" style={{margin:0}}><bdi>{q.currency} {q.total}</bdi></p>
   <dl className="u-col" style={{margin:0,gap:8}}>
   {(["original","discount","tax"] as const).map(key=><div className="u-between" key={key}><dt>{c[key]}</dt><dd style={{margin:0}}><bdi>{q.currency} {q[key]}</bdi></dd></div>)}
   <div className="u-between"><dt>{c.merchant}</dt><dd style={{margin:0}}>{q.merchant}</dd></div>
   <div className="u-between"><dt>{c.expiry}</dt><dd style={{margin:0}}><bdi>{expiry}</bdi></dd></div>
   </dl>
  </div>
  <p role="status" className="u-cap">{c[q.status]}</p><button type="button" className="u-btn p" disabled aria-disabled="true">{c.pay}</button>
 </section>;
}
