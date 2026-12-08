export type FormLocale = "ar" | "en";
export type ValidationCode = "required" | "invalid" | "unsupported";
type Result<T> = {ok:true;value:T} | {ok:false;code:ValidationCode};
export type Rule<T> = (value:FormDataEntryValue | null)=>Result<T>;
type Schema = Record<string,Rule<unknown>>;
export type Values<S extends Schema> = {[K in keyof S]: S[K] extends Rule<infer T> ? T : never};
export type FieldErrors<S extends Schema> = Partial<Record<keyof S,string>>;
const copy = {
  ar:{required:"هذا الحقل مطلوب.",invalid:"القيمة المدخلة غير صحيحة.",unsupported:"هذا الخيار غير متاح."},
  en:{required:"This field is required.",invalid:"Enter a valid value.",unsupported:"This option is not available."},
} satisfies Record<FormLocale,Record<ValidationCode,string>>;
export function requiredText(options:{min?:number;max:number;trim?:boolean;pattern?:RegExp}):Rule<string> {
  return (value)=>{
    if(value===null || value==="") return {ok:false,code:"required"};
    if(typeof value!=="string") return {ok:false,code:"invalid"};
    const text=options.trim===false?value:value.trim();
    if(!text) return {ok:false,code:"required"};
    if(text.length<(options.min??1)||text.length>options.max) return {ok:false,code:"invalid"};
    if(options.pattern && !new RegExp(options.pattern.source,options.pattern.flags.replace(/[gy]/g,"")).test(text)) return {ok:false,code:"invalid"};
    return {ok:true,value:text};
  };
}
export function oneOf<const T extends readonly string[]>(allowed:T):Rule<T[number]> {
  return (value)=>value===null||value===""?{ok:false,code:"required"}:
    typeof value==="string"&&allowed.includes(value)?{ok:true,value}:{ok:false,code:"unsupported"};
}
export function requiredConsent(value:FormDataEntryValue|null):Result<true> {
  return value==="on"?{ok:true,value:true}:{ok:false,code:"required"};
}
export function validateForm<S extends Schema>(schema:S,form:FormData,locale:FormLocale):
  {ok:true;values:Values<S>} | {ok:false;errors:FieldErrors<S>} {
  const values:Record<string,unknown>=Object.create(null);
  const errors:Record<string,string>=Object.create(null);
  for(const [name,rule] of Object.entries(schema)) {
    const entries=form.getAll(name);
    if(entries.length>1) {errors[name]=copy[locale].invalid;continue;}
    const result=rule(entries[0]??null);
    if(result.ok) values[name]=result.value;
    else errors[name]=copy[locale][result.code];
  }
  // Unlisted form keys never flow to a payload. This is client UX validation,
  // not an authentication, consent, eligibility or server validation boundary.
  return Object.keys(errors).length?{ok:false,errors:errors as FieldErrors<S>}:
    {ok:true,values:values as Values<S>};
}
export function focusFirstInvalid(form:HTMLFormElement):boolean {
  for(const field of Array.from(form.elements)) {
    if(field instanceof HTMLElement && field.matches("input, select, textarea")
      && field.getAttribute("aria-invalid")==="true"
      && !field.matches(":disabled, input[type=hidden]")
      && !field.closest('[hidden], [inert], [aria-hidden="true"]')
      && field.getClientRects().length>0
      && field.ownerDocument.defaultView?.getComputedStyle(field).visibility==="visible") {
      field.focus();
      if(field.ownerDocument.activeElement===field) return true;
    }
  }
  return false;
}

export function focusFormError(form:HTMLFormElement,summary:HTMLElement|null):boolean {
  if(focusFirstInvalid(form)) return true;
  if(!summary || !form.contains(summary)
    || summary.closest('[hidden], [inert], [aria-hidden="true"]')
    || !summary.getClientRects().length
    || summary.ownerDocument.defaultView?.getComputedStyle(summary).visibility!=="visible") return false;
  summary.focus();
  return summary.ownerDocument.activeElement===summary;
}
