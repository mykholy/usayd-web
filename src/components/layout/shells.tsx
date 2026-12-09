import type { ReactNode } from "react";
import Link from "next/link";
import type { Locale } from "../../lib/preferences/display";

type ShellProps = { locale: Locale; children: ReactNode };
type NavItem = { href: string; label: string; current?: boolean };
type Role = "learner" | "teacher" | "supervisor" | "admin";
const names = {
  ar: { brand: "أكاديمية أُسَيْد", navigation: "التنقل", menu: "القائمة", skip: "انتقل إلى المحتوى الرئيسي", learner: "المتعلم", teacher: "المعلم", supervisor: "المشرف", admin: "الإدارة" },
  en: { brand: "Usayd Academy", navigation: "Navigation", menu: "Menu", skip: "Skip to main content", learner: "Learner", teacher: "Teacher", supervisor: "Supervisor", admin: "Administration" },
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

function SkipToContent({locale}:{locale:Locale}) {
  return <a className="usayd-skip-link" href="#main">{names[locale].skip}</a>;
}

function BrandMark(){
  return <svg className="usayd-brand-mark" width="48" height="48" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d="M14 31 A18 18 0 0 1 50 31" fill="none" stroke="#E8B04B" strokeWidth="6" strokeLinecap="round"/>
    <path d="M32 16V22.8M24.2 18.2V24.6M39.8 18.2V24.6" fill="none" stroke="#E8B04B" strokeWidth="1.3" strokeLinecap="round"/>
    <circle cx="32" cy="26" r="3.2" fill="#E8B04B"/><circle cx="24.2" cy="27" r="2.4" fill="#E8B04B"/><circle cx="39.8" cy="27" r="2.4" fill="#E8B04B"/>
    <path d="M30.6 51V41.4C25 38.4 18 38 12 40V48.6C18 46.6 25 47.4 30.6 51ZM33.4 51V41.4C39 38.4 46 38 52 40V48.6C46 46.6 39 47.4 33.4 51Z" fill="#F3EBDA"/>
  </svg>;
}

const footerCopy = {
  ar: { description: "مساحة تعليمية نعمل على تجهيزها لحفظ القرآن والتلاوة وتعلّم العربية.", navigation: "روابط الموقع", status: "المنصة قيد التجهيز", note: "الحجز والاشتراك غير متاحين حاليًا." },
  en: { description: "A learning space we are preparing for Quran memorization, recitation and Arabic.", navigation: "Footer navigation", status: "Platform in preparation", note: "Booking and enrollment are currently unavailable." },
} as const;

function PublicFooter({ locale, links }: { locale: Locale; links: readonly NavItem[] }) {
  const copy = footerCopy[locale];
  return <footer className="u-foot usayd-public-footer">
    <div className="usayd-footer-grid">
      <div className="usayd-footer-intro">
        <Link href="/" className="u-brand usayd-footer-brand"><BrandMark/><b>{names[locale].brand}</b></Link>
        <p>{copy.description}</p>
      </div>
      {links.length > 0 && <nav aria-label={copy.navigation} className="usayd-footer-nav">
        <p className="usayd-footer-label">{copy.navigation}</p>
        <ul>{links.map(({ href, label }) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
      </nav>}
      <div className="usayd-footer-status">
        <p className="usayd-footer-label"><span className="usayd-footer-dot" aria-hidden="true"/>{copy.status}</p>
        <p>{copy.note}</p>
      </div>
    </div>
  </footer>;
}

export function PublicShell({ locale, children, links = [], preferences, mainClassName = "" }: ShellProps & {
  links?: readonly NavItem[]; preferences?: ReactNode; mainClassName?: string;
}) {
  const safe=links.filter(({href})=>/^\/(?!\/)[^\\\s]*$/.test(href));
  return <div className="usayd-public-shell">
    <SkipToContent locale={locale}/>
    <header className="u-pub usayd-public-header">
      <Link className="u-brand usayd-public-brand" href="/"><BrandMark/><b>{names[locale].brand}</b></Link>
      {safe.length>0&&<>
        <div className="usayd-public-desktop-nav"><Nav locale={locale} items={safe}/></div>
        <details className="usayd-public-mobile-nav"><summary><span aria-hidden="true">☰</span> {names[locale].menu}</summary><Nav locale={locale} items={safe}/></details>
      </>}
      {preferences}
    </header>
    <main className={["u-content",mainClassName].filter(Boolean).join(" ")} id="main" tabIndex={-1}>{children}</main>
    <PublicFooter locale={locale} links={safe}/>
  </div>;
}

export function AuthShell({ locale, children, brandContent }: ShellProps & { brandContent?: ReactNode }) {
  return <div className="usayd-auth-shell">
    <SkipToContent locale={locale}/>
    <aside className="u-auth-side"><span className="u-brand"><b>{names[locale].brand}</b></span>{brandContent}</aside>
    <main id="main" tabIndex={-1} className="u-auth-main">{children}</main>
  </div>;
}

export function RoleShell({ locale, role, links, toolbar, children }: ShellProps & {
  role: Role; links: readonly NavItem[]; toolbar?: ReactNode;
}) {
  // A future protected route must establish its server-side authorization before rendering.
  return <div className="u-app usayd-role-shell">
    <SkipToContent locale={locale}/>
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
      <main id="main" tabIndex={-1} className="u-content">{children}</main>
    </div>
  </div>;
}
