"use client";
import {useEffect,useRef} from "react";
import type {ReactNode} from "react";
import {focusFormError} from "@/lib/forms/validation";

export function FormErrorFocus({attempt,invalid,message,children}:{
  attempt:number; invalid:boolean; message?:string; children:ReactNode;
}) {
  const root=useRef<HTMLDivElement>(null);
  const summary=useRef<HTMLParagraphElement>(null);
  useEffect(()=>{
    if(!invalid||attempt<=0) return;
    const form=root.current?.closest("form");
    if(form) focusFormError(form,summary.current);
  },[attempt,invalid,message]);
  return <div ref={root}>
    {invalid&&message&&<p ref={summary} className="u-help err" role="alert" tabIndex={-1}>{message}</p>}
    {children}
  </div>;
}
