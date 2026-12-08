import type {Locale} from "../preferences/display";

const tracks=[
 {key:"quran_memorization",slug:"quran-memorization",number:"01",ar:{title:"حفظ القرآن الكريم",description:"مسار للحفظ والمراجعة المنتظمة.",focus:"الحفظ والمراجعة"},en:{title:"Quran memorization",description:"A track for memorization and regular revision.",focus:"Memorization and revision"}},
 {key:"tajweed",slug:"tajweed",number:"02",ar:{title:"تصحيح التلاوة والتجويد",description:"مسار لتحسين القراءة وتطبيق أحكام التجويد.",focus:"التلاوة والتجويد"},en:{title:"Recitation and Tajweed",description:"A track for improving recitation and applying Tajweed rules.",focus:"Recitation and Tajweed"}},
 {key:"arabic",slug:"arabic",number:"03",ar:{title:"تعليم اللغة العربية",description:"مسار لفهم اللغة وتنمية مهارات القراءة.",focus:"اللغة والقراءة"},en:{title:"Arabic language",description:"A track for understanding Arabic and developing reading skills.",focus:"Language and reading"}},
] as const;

// Owner-delegated editorial preview, not an API response, active catalogue,
// academic syllabus or claim that enrollment is available.
export function plannedPrograms(locale:Locale){
 return tracks.map(track=>({key:track.key,slug:track.slug,number:track.number,...track[locale]}));
}

export type PlannedProgramKey=(typeof tracks)[number]["key"];
export function findPlannedProgram(locale:Locale,slug:string){
 return plannedPrograms(locale).find(track=>track.slug===slug);
}
