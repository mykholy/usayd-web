import type {ReactNode} from "react";

type Locale="ar"|"en";
type Column<Row>={key:string;label:string;numeric?:boolean;render:(row:Row)=>ReactNode};
type TableState<Row>={kind:"ready";rows:readonly Row[]}|{kind:"loading"|"empty"|"forbidden"|"error"};
const copy={
 ar:{loading:"جارٍ تحميل البيانات",empty:"لا توجد نتائج",forbidden:"لا تملك صلاحية عرض البيانات",error:"تعذر تحميل البيانات",next:"التالي",previous:"السابق",page:"صفحة",of:"من",filter:"تصفية",clear:"مسح التصفية"},
 en:{loading:"Loading records",empty:"No results",forbidden:"You do not have permission to view these records",error:"Could not load records",next:"Next",previous:"Previous",page:"Page",of:"of",filter:"Filter",clear:"Clear filters"},
} as const;
export function DataTable<Row>({caption,columns,state,rowKey,locale}:{caption:string;columns:readonly Column<Row>[];state:TableState<Row>;rowKey:(row:Row)=>string;locale:Locale}){
 const labels=copy[locale];
 if(state.kind!=="ready"||state.rows.length===0){
  const kind=state.kind==="ready"?"empty":state.kind;
  return <section className="u-card u-state" aria-label={caption} aria-busy={kind==="loading"||undefined} role={kind==="error"?"alert":"status"}>
   <h2 className="u-h2">{labels[kind]}</h2>{kind==="loading"&&<div className="u-sk" aria-hidden="true"/>}
  </section>;
 }
 return <div className="u-dt"><div className="u-tablebox"><table className="u-table" role="table">
  <caption>{caption}</caption><thead role="rowgroup"><tr role="row">{columns.map(c=><th key={c.key} scope="col" role="columnheader">{c.label}</th>)}</tr></thead>
  <tbody role="rowgroup">{state.rows.map(row=><tr key={rowKey(row)} role="row">{columns.map(c=><td role="cell" key={c.key} data-label={c.label} className={c.numeric?"num":undefined}>{c.numeric?<bdi>{c.render(row)}</bdi>:c.render(row)}</td>)}</tr>)}</tbody>
 </table></div></div>;
}
function safePath(path:string){
 if(!/^\/(?!\/)[A-Za-z0-9/_-]*$/.test(path))throw new Error("Invalid internal list path");
 return path;
}
function assertFilterKey(key:string){
 if(!/^[a-z][a-z0-9_]{0,39}$/.test(key)||key==="page")throw new Error("Invalid categorical filter");
}
function assertFilterValue(value:string){
 if(!/^[A-Za-z0-9_-]{1,80}$/.test(value))throw new Error("Invalid categorical filter");
}
export function pageHref(path:string,page:number,filters:Readonly<Record<string,string>>={}){
 if(!Number.isSafeInteger(page)||page<1)throw new Error("Invalid page");
 const query=new URLSearchParams();
 for(const [key,value] of Object.entries(filters)){
  // Only approved categorical filters supplied by the caller, never names, emails or free text.
  assertFilterKey(key);
  if(value==="")continue;
  assertFilterValue(value);
  query.set(key,value);
 }
 query.set("page",String(page));return safePath(path)+"?"+query.toString();
}
export function Pagination({path,page,totalPages,filters,locale}:{path:string;page:number;totalPages:number;filters?:Readonly<Record<string,string>>;locale:Locale}){
 if(!Number.isSafeInteger(totalPages)||totalPages<1||!Number.isSafeInteger(page)||page<1||page>totalPages)throw new Error("Invalid pagination bounds");
 const l=copy[locale];
 return <nav className="u-pager" aria-label={locale==="ar"?"التنقل بين الصفحات":"Pagination"}>
  {page>1?<a className="u-btn s" href={pageHref(path,page-1,filters)}>{l.previous}</a>:<button className="u-btn s" disabled>{l.previous}</button>}
  <span aria-current="page" className="u-cap">{l.page} <bdi>{page}</bdi> {l.of} <bdi>{totalPages}</bdi></span>
  {page<totalPages?<a className="u-btn s" href={pageHref(path,page+1,filters)}>{l.next}</a>:<button className="u-btn s" disabled>{l.next}</button>}
 </nav>;
}
export function CategoricalFilter({path,name,label,options,selected,locale}:{path:string;name:string;label:string;options:readonly {value:string;label:string}[];selected?:string;locale:Locale}){
 const action=safePath(path);assertFilterKey(name);
 for(const option of options)assertFilterValue(option.value);
 if(selected!==undefined&&selected!==""&&!options.some(o=>o.value===selected))throw new Error("Unknown filter option");
 return <form className="u-filters" action={action} method="get"><label>{label} <select className="u-input" name={name} defaultValue={selected??""}><option value="">{locale==="ar"?"الكل":"All"}</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label><button className="u-btn s" type="submit">{copy[locale].filter}</button><a className="u-btn g" href={action}>{copy[locale].clear}</a></form>;
}
export function BarChart({title,points,locale,unit=""}:{title:string;points:readonly {key:string;label:string;value:number}[];locale:Locale;unit?:string}){
 if(points.length>24||points.some(p=>!Number.isFinite(p.value)||p.value<0))throw new Error("Invalid chart values");
 if(!points.length)return <section className="u-card u-state" role="status"><h2>{title}</h2><p>{copy[locale].empty}</p></section>;
 const max=Math.max(1,...points.map(p=>p.value));const format=new Intl.NumberFormat(locale);
 return <figure className="u-card u-data-chart"><figcaption className="u-t">{title}</figcaption>
  <div className="u-chart" aria-hidden="true">{points.map(p=><div key={p.key}><span style={{height:(p.value/max*100)+"%"}}/>{p.label}</div>)}</div>
  <ul className="u-chart-values">{points.map(p=><li key={p.key}>{p.label}: <bdi>{format.format(p.value)} {unit}</bdi></li>)}</ul>
 </figure>;
}
