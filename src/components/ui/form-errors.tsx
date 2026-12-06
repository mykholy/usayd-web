"use client";
import {useEffect,useRef} from "react";
import type {ReactNode} from "react";
import {focusFirstInvalid} from "@/lib/forms/validation";
export function FormErrorFocus({attempt,invalid,children}:{
  attempt:number; invalid:boolean; children:ReactNode;
}) {
  const root=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!invalid||attempt<=0) return;
    const form=root.current?.closest("form");
    if(form) focusFirstInvalid(form);
  },[attempt,invalid]);
  return <div ref={root}>{children}</div>;
}
