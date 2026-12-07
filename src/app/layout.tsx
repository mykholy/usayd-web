import type {Metadata} from "next";
import type {ReactNode} from "react";
import {readDisplayPreferences} from "@/lib/preferences/server";
import { LayoutLocaleProvider } from "@/components/layout/locale-context";
import "./globals.css";
import "../styles/shells.css";
import "../styles/data-display.css";
export const metadata:Metadata={title:"أكاديمية أُسَيْد | Usayd Academy",robots:{index:false,follow:false}};
export default async function RootLayout({children}:Readonly<{children:ReactNode}>) {
  const {locale,dir,theme}=await readDisplayPreferences();
  return <html lang={locale} dir={dir} data-theme={theme}><body className="u-root" lang={locale}><LayoutLocaleProvider locale={locale}>{children}</LayoutLocaleProvider></body></html>;
}
