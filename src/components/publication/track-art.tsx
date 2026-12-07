import type {PlannedProgramKey} from "@/lib/publication/planned-programs";

export function TrackArt({kind}:{kind:PlannedProgramKey}){
 return <svg viewBox="0 0 320 180" aria-hidden="true" focusable="false" className="program-art">
  <path d="M66 180V112a94 94 0 0 1 188 0v68" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="1.5"/>
  <path d="M87 180v-63a73 73 0 0 1 146 0v63" fill="none" stroke="currentColor" strokeOpacity=".4" strokeWidth="1.5"/>
  <circle cx="160" cy="74" r="37" fill="currentColor" opacity=".08"/>
  {kind==="quran_memorization"?<g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M160 140c-20-17-47-21-68-16V78c25-5 48 2 68 17 20-15 43-22 68-17v46c-21-5-48-1-68 16Z"/><path d="M160 95v45M104 90c16-2 31 2 44 10m24 0c13-8 28-12 44-10"/></g>:kind==="tajweed"?<g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="160" cy="108" r="43"/><path d="M121 108h12l8-18 11 37 12-44 10 32 8-7h17"/></g>:<g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="108" y="78" width="104" height="66" rx="14"/><path d="M124 99h49m-49 17h72m-72 12h38M185 99h11"/></g>}
  <path d="M160 19v14m-7-7h14M63 48v8m-4-4h8m190-4v8m-4-4h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
 </svg>;
}
