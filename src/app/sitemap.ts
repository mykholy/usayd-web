import type {MetadataRoute} from "next";
import {publicationSitemap} from "@/lib/publication/seo";
export default function sitemap():MetadataRoute.Sitemap{return publicationSitemap();}
