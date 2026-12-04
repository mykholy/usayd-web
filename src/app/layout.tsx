import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
export const metadata: Metadata = {title: "أكاديمية أُسَيْد | Usayd Academy",robots:{index:false,follow:false}};
export default function RootLayout({children}:Readonly<{children:ReactNode}>) {
  return <html lang="ar" dir="rtl" data-theme="light"><body className="u-root">{children}</body></html>;
}
