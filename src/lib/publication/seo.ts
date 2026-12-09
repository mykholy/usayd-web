import type {Metadata,MetadataRoute} from "next";
import type {Locale} from "../preferences/display";

// Explicit release boundary: changing this policy requires publication acceptance.
// Never derive public origin or indexability from a request Host or NODE_ENV.
export const PUBLIC_ORIGIN="https://usaydacademy.com";
export const publicationOpen=false;
const copy={
 ar:{title:"أكاديمية أُسَيْد",description:"أكاديمية أُسَيْد — التسجيل غير متاح حالياً."},
 en:{title:"Usayd Academy",description:"Usayd Academy — registration is currently closed."},
} as const;

export function prelaunchMetadata(locale:Locale,page?:Readonly<{title:string;description:string}>):Metadata {
 return {
  title:page?`${page.title} | ${copy[locale].title}`:copy[locale].title,
  description:page?`${page.description} ${copy[locale].description}`:copy[locale].description,
  robots:{index:false,follow:false,nocache:true,googleBot:{index:false,follow:false}},
 };
}

// A canonical candidate is a validated, approved route on the official domain;
// no request origin, free text, private account route, query, or fragment.
export function publicCanonicalCandidate(path:string):string {
 if(path!=="/"&&!/^\/programs(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(path)&&path!=="/pricing")
  throw new Error("Unapproved public canonical candidate");
 return new URL(path,PUBLIC_ORIGIN).href;
}

export function publicationRobots():MetadataRoute.Robots {
 return {rules:{userAgent:"*",disallow:"/"}};
}

export function publicationSitemap():MetadataRoute.Sitemap {
 // Closed publication has no approved indexable pages.
 return [];
}
