import type { ReactNode } from "react";
import type { Locale } from "../../lib/preferences/display";

type ShellProps = { locale: Locale; children: ReactNode };
type NavItem = { href: string; label: string; current?: boolean };
type Role = "learner" | "teacher" | "supervisor" | "admin";
const names = {
  ar: { brand: "أكاديمية أُسَيْد", navigation: "التنقل", menu: "القائمة", learner: "المتعلم", teacher: "المعلم", supervisor: "المشرف", admin: "الإدارة" },
  en: { brand: "Usayd Academy", navigation: "Navigation", menu: "Menu", learner: "Learner", teacher: "Teacher", supervisor: "Supervisor", admin: "Administration" },
} as const;

// Only render application-local destinations explicitly supplied by the caller.
// Role labels and navigation are presentation, never an authorization decision.
function Nav({ locale, items, sidebar = false }: { locale: Locale; items: readonly NavItem[]; sidebar?: boolean }) {
  const safe = items.filter(({ href }) => /^\/(?!\/)[^\\\s]*$/.test(href));
  if (!safe.length) return null;
  return <nav aria-label={names[locale].navigation} className={sidebar ? "u-col" : undefined}>
    {safe.map(({ href, label, current }) => <a key={href} href={href} className={sidebar ? `u-nav${current ? " on" : ""}` : undefined} aria-current={current ? "page" : undefined}>{label}</a>)}
  </nav>;
}

export function PublicShell({ locale, children, links = [] }: ShellProps & { links?: readonly NavItem[] }) {
  return <div className="usayd-public-shell">
    <header className="u-pub"><span className="u-brand"><b>{names[locale].brand}</b></span><Nav locale={locale} items={links}/></header>
    <main className="u-content" id="main">{children}</main>
    <footer className="u-foot"><span className="u-brand"><b>{names[locale].brand}</b></span></footer>
  </div>;
}

export function AuthShell({ locale, children, brandContent }: ShellProps & { brandContent?: ReactNode }) {
  return <div className="usayd-auth-shell">
    <aside className="u-auth-side"><span className="u-brand"><b>{names[locale].brand}</b></span>{brandContent}</aside>
    <main id="main" className="u-auth-main">{children}</main>
  </div>;
}

export function RoleShell({ locale, role, links, toolbar, children }: ShellProps & {
  role: Role; links: readonly NavItem[]; toolbar?: ReactNode;
}) {
  // A future protected route must establish its server-side authorization before rendering.
  return <div className="u-app usayd-role-shell">
    <aside className="u-side" aria-label={names[locale][role]}>
      <span className="u-brand"><b>{names[locale].brand}</b></span>
      <p className="u-scope">{names[locale][role]}</p>
      <Nav locale={locale} items={links} sidebar/>
    </aside>
    <div className="u-main">
      <header className="u-mbar"><details className="usayd-mobile-menu">
        <summary>{names[locale].menu} · {names[locale][role]}</summary>
        <Nav locale={locale} items={links} sidebar/>
      </details></header>
      {toolbar && <div className="u-top">{toolbar}</div>}
      <main id="main" className="u-content">{children}</main>
    </div>
  </div>;
}
