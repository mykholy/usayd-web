"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/preferences/display";
import "@/styles/admin-dashboard.css";

const copy = {
  ar: {
    brand: "منصة وسائد - الإدارة",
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

export function AdminShell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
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
    <aside className="u-admin-sidebar">
      <div className="u-admin-brand">
        <span>🛡️</span>
        <span>{c.brand}</span>
      </div>
      <nav className="u-admin-nav">
        {links.map((link) => {
          const active = pathname === link.href;
          return <Link key={link.href} href={link.href} className="u-admin-nav-link" aria-current={active ? "page" : undefined}>
            <bdi>{link.label}</bdi>
          </Link>;
        })}
      </nav>
    </aside>
    <main className="u-admin-main">
      <div className="u-admin-content">
        {children}
      </div>
    </main>
  </div>;
}
