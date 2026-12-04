import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { useId } from "react";

type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger";
const variants: Record<ButtonVariant, string> = {primary:"p",accent:"a",secondary:"s",ghost:"g",danger:"d"};
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {variant?: ButtonVariant; size?: "sm" | "md" | "lg"; busy?: boolean};
export function Button({variant="primary",size="md",busy=false,disabled=false,type="button",className="",children,...props}: ButtonProps) {
  return <button {...props} type={type} disabled={disabled || busy} aria-disabled={disabled || busy || undefined} aria-busy={busy || undefined} className={["u-btn",variants[variant],size==="md"?"":size,className].filter(Boolean).join(" ")}>{children}</button>;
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
export function TextField({label,hint,error,id:providedId,className="",type="text",...props}: InputHTMLAttributes<HTMLInputElement> & {label:string;hint?:string;error?:string}) {
  const generated=useId();
  const id=providedId ?? generated;
  const described=[props["aria-describedby"],hint ? id+"-hint":undefined,error ? id+"-error":undefined].filter(Boolean).join(" ");
  return <div className="u-field"><label htmlFor={id}>{label}{props.required && <span className="req" aria-hidden="true"> *</span>}</label><input {...props} id={id} type={type} dir={props.dir ?? (["email","tel"].includes(type)?"ltr":undefined)} className={["u-input",error?"err":"",className].filter(Boolean).join(" ")} aria-invalid={Boolean(error)||undefined} aria-describedby={described||undefined}/>{hint&&<p className="u-help" id={id+"-hint"}>{hint}</p>}{error&&<p role="alert" className="u-help err" id={id+"-error"}>{error}</p>}</div>;
}
export function Checkbox({label,id:providedId,...props}: Omit<InputHTMLAttributes<HTMLInputElement>,"type"> & {label:ReactNode}) {
  const generated=useId();
  const id=providedId??generated;
  return <label htmlFor={id} className="u-check"><input {...props} id={id} type="checkbox"/><span>{label}</span></label>;
}
export function SegmentedControl({label,children}: {label:string;children:ReactNode}) {
  return <div role="group" aria-label={label} className="u-seg">{children}</div>;
}
export function SegmentedOption({selected,children,...props}: ButtonHTMLAttributes<HTMLButtonElement>&{selected:boolean}) {
  return <button {...props} type="button" aria-pressed={selected} className={selected?"on":undefined}>{children}</button>;
}
export function RouteTabs({label,children}: {label:string;children:ReactNode}) {
  return <nav aria-label={label} className="u-tabs">{children}</nav>;
}
export function Stepper({steps,current,label}: {steps:readonly string[];current:number;label:string}) {
  return <ol className="u-steps" aria-label={label} style={{listStyle:"none",padding:0}}>{steps.map((step,index)=><li key={index} className={`u-step${index===current?" on":index<current?" done":""}`} aria-current={index===current?"step":undefined}><i aria-hidden="true">{index+1}</i>{step}</li>)}</ol>;
}
