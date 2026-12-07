import type {Metadata} from "next";
import type {ReactNode} from "react";
import {readDisplayPreferences} from "@/lib/preferences/server";
import {prelaunchMetadata} from "@/lib/publication/seo";
import { LayoutLocaleProvider } from "@/components/layout/locale-context";
import "./globals.css";
import "../styles/shells.css";
import "../styles/data-display.css";
export async function generateMetadata():Promise<Metadata>{
 const {locale}=await readDisplayPreferences();
 return prelaunchMetadata(locale);
}
export default async function RootLayout({children}:Readonly<{children:ReactNode}>) {
  const {locale,dir,theme}=await readDisplayPreferences();
  return <html lang={locale} dir={dir} data-theme={theme}><body className="u-root" lang={locale}><LayoutLocaleProvider locale={locale}>{children}</LayoutLocaleProvider></body></html>;
}
