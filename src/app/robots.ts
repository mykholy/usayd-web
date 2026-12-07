import type {MetadataRoute} from "next";
import {publicationRobots} from "@/lib/publication/seo";
export default function robots():MetadataRoute.Robots{return publicationRobots();}
