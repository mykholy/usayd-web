"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale, Theme } from "@/lib/preferences/display";
import { PublicDisplaySettings } from "@/components/publication/display-settings";
import "@/styles/admin-dashboard.css";

const copy = {
  ar: {
    brand: "منصة وسائد - الإدارة",
    skip: "تخطّ إلى المحتوى الرئيسي",
    navLabel: "التنقل الإداري",
    toolbarNote: "مركز التحكم الإداري",
    dash: "لوحة القيادة التنفيذية",
    users: "المستخدمون والموظفون",
    teachers: "المعلمون",
    programs: "البرامج والباقات",
    bookings: "الحجوزات والدروس",
    finance: "المالية والاشتراكات",
    audit: "سجل التدقيق",
    settings: "الإعدادات وأعلام الميزات",
  },
  en: {
    brand: "Usayd Admin",
    skip: "Skip to main content",
    navLabel: "Admin navigation",
    toolbarNote: "Admin control center",
    dash: "Executive Dashboard",
    users: "Users & Staff",
    teachers: "Teachers",
    programs: "Programs & Plans",
    bookings: "Bookings & Lessons",
    finance: "Finance & Subscriptions",
    audit: "Audit Trail",
    settings: "Settings & Flags",
  },
} as const;

export function AdminShell({ locale, theme, children }: { locale: Locale; theme: Theme; children: React.ReactNode }) {
  const c = copy[locale];
  const pathname = usePathname();

  const links = [
    { href: "/admin", label: c.dash },
    { href: "/admin/users", label: c.users },
    { href: "/admin/teachers", label: c.teachers },
    { href: "/admin/programs", label: c.programs },
    { href: "/admin/bookings", label: c.bookings },
    { href: "/admin/finance", label: c.finance },
    { href: "/admin/audit", label: c.audit },
    { href: "/admin/settings", label: c.settings },
  ];

  return <div className="u-admin-layout">
    <a className="u-skip" href="#main-content">{c.skip}</a>
    <aside className="u-admin-sidebar">
      <div className="u-admin-brand">
        <span aria-hidden="true">🛡️</span>
        <span>{c.brand}</span>
      </div>
      <nav className="u-admin-nav" aria-label={c.navLabel}>
        {links.map((link) => {
          const active = pathname === link.href;
          return <Link key={link.href} href={link.href} className="u-admin-nav-link" aria-current={active ? "page" : undefined}>
            <bdi>{link.label}</bdi>
          </Link>;
        })}
      </nav>
    </aside>
    <div className="u-admin-main">
      <header className="u-admin-header">
        <span className="u-cap u-muted">{c.toolbarNote}</span>
        <PublicDisplaySettings locale={locale} theme={theme} />
      </header>
      <main id="main-content" tabIndex={-1} className="u-admin-content">
        {children}
      </main>
    </div>
  </div>;
}
