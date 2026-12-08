"use client";
import {useEffect,useRef} from "react";
import type {ReactNode} from "react";
import {focusFormError} from "@/lib/forms/validation";

export function FormErrorFocus({attempt,invalid,message,children}:{
  attempt:number; invalid:boolean; message?:string; children:ReactNode;
}) {
  const root=useRef<HTMLDivElement>(null);
  const summary=useRef<HTMLParagraphElement>(null);
  const lastFocus=useRef<{attempt:number;focused:boolean;hasMessage:boolean}|null>(null);
  const hasMessage=Boolean(message);
  useEffect(()=>{
    if(!invalid||attempt<=0){lastFocus.current=null;return;}
    const previous=lastFocus.current;
    const newAttempt=previous?.attempt!==attempt;
    const summaryBecameAvailable=hasMessage&&!previous?.hasMessage;
    if(newAttempt||(!previous?.focused&&summaryBecameAvailable)){
      const form=root.current?.closest("form");
      lastFocus.current={attempt,focused:form?focusFormError(form,summary.current):false,hasMessage};
    }else if(previous){
      previous.hasMessage=hasMessage;
    }
  },[attempt,invalid,hasMessage]);
  return <div ref={root}>
    {invalid&&message&&<p ref={summary} className="u-help err" role="alert" tabIndex={-1}>{message}</p>}
    {children}
  </div>;
}
