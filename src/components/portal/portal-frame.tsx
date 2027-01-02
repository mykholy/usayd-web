import type { ReactNode } from "react";
import { RoleShell } from "@/components/layout/shells";
import { PublicDisplaySettings } from "@/components/publication/display-settings";
import { PortalLogoutButton } from "@/components/portal/portal-logout-button";
import type { Locale, Theme } from "@/lib/preferences/display";
import { prelaunchMetadata } from "@/lib/publication/seo";
import "@/styles/portal.css";

type PortalRole = "learner" | "teacher" | "admin";
export const portalMeta = (locale: Locale, title: readonly [string, string], description: readonly [string, string]) =>
  prelaunchMetadata(locale, { title: locale === "ar" ? title[0] : title[1], description: locale === "ar" ? description[0] : description[1] });

const nav = (role: PortalRole, l: Locale, p: string) => role === "learner"
  ? [
      { href: "/learner", label: l === "ar" ? "لوحة المتعلم" : "Overview", current: p === "/learner" },
      { href: "/learner/bookings", label: l === "ar" ? "حجز الحصص" : "Bookings", current: p === "/learner/bookings" },
      { href: "/learner/subscription", label: l === "ar" ? "الاشتراك والتسعير" : "Subscription", current: p === "/learner/subscription" },
      { href: "/learner/profile", label: l === "ar" ? "الملف الشخصي" : "Profile", current: p === "/learner/profile" },
      { href: "/learner/payments", label: l === "ar" ? "المدفوعات والائتمان" : "Payments & Credit", current: p === "/learner/payments" },
      { href: "/learner/learning-plan", label: l === "ar" ? "خطة التعلم" : "Learning Plan", current: p === "/learner/learning-plan" },
      { href: "/teachers", label: l === "ar" ? "المعلمون" : "Teachers", current: p === "/teachers" },
      { href: "/programs", label: l === "ar" ? "البرامج" : "Programs" },
    ]
  : [

      { href: role === "teacher" ? "/teacher" : "/admin", label: role === "teacher" ? (l === "ar" ? "جدول المعلم" : "Schedule") : (l === "ar" ? "لوحة العمليات" : "Operations"), current: p === (role === "teacher" ? "/teacher" : "/admin") },
      { href: "/programs", label: l === "ar" ? "البرامج" : "Programs" },
    ];

const notes = {
  learner: { ar: "مساحة المتعلم — متصلة بالخادم", en: "Learner workspace — live API" },
  teacher: { ar: "مساحة المعلم — متصلة بالخادم", en: "Teacher workspace — live API" },
  admin: { ar: "وحدة العمليات — للإدارة فقط", en: "Operations console — admin only" },
} as const;

export function PortalFrame({ locale, theme, role, currentPath, children }: { locale: Locale; theme: Theme; role: PortalRole; currentPath: string; children: ReactNode }) {
  return (
    <RoleShell locale={locale} role={role} links={nav(role, locale, currentPath)} toolbar={
      <div className="u-portal-toolbar" role="region" aria-label={notes[role][locale]}>
        <p className="u-portal-toolbar-meta">{notes[role][locale]}</p>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <PublicDisplaySettings locale={locale} theme={theme} />
          <PortalLogoutButton locale={locale} />
        </div>
      </div>
    }>{children}</RoleShell>
  );
}
