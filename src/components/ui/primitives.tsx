import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes, ReactNode } from "react";
import { useId } from "react";

type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger";
const variants: Record<ButtonVariant, string> = {primary:"p",accent:"a",secondary:"s",ghost:"g",danger:"d"};
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {variant?: ButtonVariant; size?: "sm" | "md" | "lg"; busy?: boolean};
export function Button({variant="primary",size="md",busy=false,disabled=false,type="button",className="",children,...props}: ButtonProps) {
  return <button {...props} type={type} disabled={disabled || busy} aria-disabled={disabled || busy || undefined} aria-busy={busy || undefined} className={["u-btn",variants[variant],size==="md"?"":size,className].filter(Boolean).join(" ")}>{busy&&<span className="u-btn-spinner" aria-hidden="true"/>}{children}</button>;
}
type Tone = "ok" | "err" | "warn" | "info" | "ai" | "lock" | "clay" | "brand" | "lamp";
export function StatusChip({tone,icon,children}: {tone:Tone;icon:ReactNode;children:ReactNode}) {
  return <span className={`u-chip ${tone}`}><span aria-hidden="true">{icon}</span>{children}</span>;
}
export function Card({variant="default",className="",children,...props}: HTMLAttributes<HTMLElement> & {variant?:"default"|"feat"|"night"|"arch"}) {
  return <section {...props} className={["u-card",variant==="default"?"":variant,className].filter(Boolean).join(" ")}>{children}</section>;
}
export function Alert({tone,title,children,icon}: {tone:"info"|"ok"|"warn"|"err"|"ai"|"lock";title:string;children?:ReactNode;icon:ReactNode}) {
  return <div className={`u-alert ${tone}`} role={tone==="err"?"alert":"status"}><span aria-hidden="true">{icon}</span><div><p className="u-t">{title}</p>{children}</div></div>;
}
export function StatePanel({title,children,icon,action,error=false}: {title:string;children:ReactNode;icon:ReactNode;action?:ReactNode;error?:boolean}) {
  return <Card className={`u-state${error?" err":""}`}><span className="u-badge" aria-hidden="true">{icon}</span><h2 className="u-h2">{title}</h2><div className="u-b">{children}</div>{action}</Card>;
}
export function LoadingSkeleton({label}: {label:string}) {
  return <div aria-busy="true" role="status" aria-label={label}><div className="u-sk" aria-hidden="true"/></div>;
}
type FieldMetadata = {label:string;hint?:string;error?:string};
type FieldControlProps = Pick<InputHTMLAttributes<HTMLInputElement>,"id"|"className"|"aria-invalid"|"aria-describedby"|"required">;

function useFieldMetadata({id:providedId,className="",hint,error,"aria-invalid":invalid,"aria-describedby":describedBy}: FieldControlProps & Pick<FieldMetadata,"hint"|"error">) {
  const generated=useId();
  const id=providedId??generated;
  const described=[...new Set([...(describedBy??"").split(/\s+/).filter(Boolean),...(hint?[id+"-hint"]:[]),...(error?[id+"-error"]:[])])].join(" ");
  return {id,className:["u-input",error?"err":"",className].filter(Boolean).join(" "),"aria-invalid":error?true:invalid,"aria-describedby":described||undefined};
}
function FieldFrame({id,label,hint,error,required,children}:FieldMetadata&{id:string;required?:boolean;children:ReactNode}) {
  return <div className="u-field">
    <label htmlFor={id}>{label}{required&&<span className="req" aria-hidden="true"> *</span>}</label>
    {children}
    {hint&&<p className="u-help" id={id+"-hint"}>{hint}</p>}
    {error&&<p role="alert" className="u-help err" id={id+"-error"}>{error}</p>}
  </div>;
}
export function TextField({label,hint,error,type="text",...props}: InputHTMLAttributes<HTMLInputElement>&FieldMetadata) {
  const control=useFieldMetadata({...props,hint,error});
  return <FieldFrame id={control.id} label={label} hint={hint} error={error} required={props.required}>
    <input {...props} {...control} type={type} dir={props.dir??(["email","tel"].includes(type)?"ltr":undefined)}/>
  </FieldFrame>;
}
export function SelectField({label,hint,error,children,...props}: SelectHTMLAttributes<HTMLSelectElement>&FieldMetadata) {
  const control=useFieldMetadata({...props,hint,error});
  return <FieldFrame id={control.id} label={label} hint={hint} error={error} required={props.required}>
    <select {...props} {...control}>{children}</select>
  </FieldFrame>;
}
export function TextAreaField({label,hint,error,...props}: TextareaHTMLAttributes<HTMLTextAreaElement>&FieldMetadata) {
  const control=useFieldMetadata({...props,hint,error});
  return <FieldFrame id={control.id} label={label} hint={hint} error={error} required={props.required}>
    <textarea {...props} {...control}/>
  </FieldFrame>;
}
export function Checkbox({label,id:providedId,...props}: Omit<InputHTMLAttributes<HTMLInputElement>,"type"> & {label:ReactNode}) {
  const generated=useId();
  const id=providedId??generated;
  return <label htmlFor={id} className="u-check"><input {...props} id={id} type="checkbox"/><span>{label}</span></label>;
}
type RadioCardChoice<Value extends string> = {
  value:Value;title:string;description?:string;disabled?:boolean;
};
type RadioCardGroupProps<Value extends string> = {
  name:string;label:string;options:readonly RadioCardChoice<Value>[];
  defaultValue?:Value;required?:boolean;disabled?:boolean;hint?:string;error?:string;
};

// Native radios own selection, focus, keyboard navigation and successful form values.
// No optimistic state, implicit selection, or domain-specific consent is inferred.
export function RadioCardGroup<Value extends string>({name,label,options,defaultValue,required=false,disabled=false,hint,error}:RadioCardGroupProps<Value>) {
  const id=useId();
  const described=[hint?id+"-hint":null,error?id+"-error":null].filter(Boolean).join(" ")||undefined;
  return <fieldset className="u-radio-field" disabled={disabled}>
    <legend id={id+"-legend"}>{label}{required&&<span className="req" aria-hidden="true"> *</span>}</legend>
    {hint&&<p className="u-help" id={id+"-hint"}>{hint}</p>}
    <div className="u-radio-group" role="radiogroup" aria-labelledby={id+"-legend"} aria-describedby={described} aria-required={required||undefined} aria-invalid={error?true:undefined}>
      {options.map((option,index)=>{
        const inputId=id+"-"+index;
        const descriptionId=option.description?inputId+"-description":undefined;
        return <label className="u-card u-radio-card" key={option.value} htmlFor={inputId}>
          <input id={inputId} type="radio" name={name} value={option.value} required={required} disabled={option.disabled}
            defaultChecked={defaultValue===option.value&&!option.disabled&&!disabled}
            aria-labelledby={inputId+"-title"} aria-describedby={[descriptionId,described].filter(Boolean).join(" ")||undefined}
            aria-invalid={error?true:undefined}/>
          <span className="u-radio-copy">
            <span className="u-t" id={inputId+"-title"}>{option.title}</span>
            {option.description&&<span className="u-help" id={descriptionId}>{option.description}</span>}
          </span>
        </label>;
      })}
    </div>
    {error&&<p className="u-help err" role="alert" id={id+"-error"}>{error}</p>}
  </fieldset>;
}
export function SegmentedControl({label,children}: {label:string;children:ReactNode}) {
  return <div role="group" aria-label={label} className="u-seg">{children}</div>;
}
export function SegmentedOption({selected,children,className="",...props}: ButtonHTMLAttributes<HTMLButtonElement>&{selected:boolean}) {
  return <button {...props} type="button" aria-pressed={selected} className={[selected?"on":"",className].filter(Boolean).join(" ")||undefined}>{children}</button>;
}
export function RouteTabs({label,children}: {label:string;children:ReactNode}) {
  return <nav aria-label={label} className="u-tabs">{children}</nav>;
}
export function Stepper({steps,current,label}: {steps:readonly string[];current:number;label:string}) {
  return <ol className="u-steps" aria-label={label} style={{listStyle:"none",padding:0}}>{steps.map((step,index)=><li key={index} className={`u-step${index===current?" on":index<current?" done":""}`} aria-current={index===current?"step":undefined}><i aria-hidden="true">{index+1}</i>{step}</li>)}</ol>;
}
