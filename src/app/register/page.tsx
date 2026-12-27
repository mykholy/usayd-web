import Link from "next/link";
import { prelaunchMetadata } from "@/lib/publication/seo";
import { AuthShell } from "@/components/layout/shells";
import { Button } from "@/components/ui/primitives";
import { RegisterForm } from "@/components/journey/register-form";
import { messages } from "@/lib/preferences/display";
import { readDisplayPreferences } from "@/lib/preferences/server";
import { setLocale, setTheme } from "../display-actions";
import "../../styles/login-preview.css";

const copy = {
  ar: {
    eyebrow: "رحلتك التعليمية",
    headline: "ابدأ مسارك القرآني.",
    description: "أنشئ حسابك لمتابعة الجلسات والتقارير التعليمية عند تفعيل الخدمة.",
    title: "إنشاء حساب",
    intro: "مرحبًا بك في أكاديمية أُسَيْد",
    home: "العودة للرئيسية",
    programs: "استكشف البرامج المخطّط لها",
    login: "إشعار حالة تسجيل الدخول",
  },
  en: {
    eyebrow: "Your learning journey",
    headline: "Start your Quranic path.",
    description: "Create an account to follow lessons and learning reports when the service is enabled.",
    title: "Create account",
    intro: "Welcome to Usayd Academy",
    home: "Back to home",
    programs: "Explore planned programs",
    login: "Sign-in availability notice",
  },
} as const;

function RegisterArt() {
  return (
    <svg className="login-art" viewBox="0 0 360 300" aria-hidden="true" focusable="false">
      <path d="M45 284V145a135 135 0 0 1 270 0v139Z" fill="#17363B" stroke="#E8B04B" strokeOpacity=".65" />
      <path d="M65 284V148a115 115 0 0 1 230 0v136M88 284V152a92 92 0 0 1 184 0v132" fill="none" stroke="#E8B04B" strokeOpacity=".35" />
      <circle cx="180" cy="116" r="51" fill="#E8B04B" opacity=".12" />
      <path d="M180 226c-32-22-58-28-94-19v-62c31-8 66 2 94 22 28-20 63-30 94-22v62c-36-9-62-3-94 19Z" fill="#F3EBDA" />
      <path d="M180 167v59M99 163c22-2 42 4 67 17m28 0c25-13 45-19 67-17" stroke="#835A10" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export async function generateMetadata() {
  const { locale } = await readDisplayPreferences();
  return prelaunchMetadata(locale, { title: copy[locale].title, description: copy[locale].description });
}

export default async function RegisterPage() {
  const { locale, theme } = await readDisplayPreferences();
  const c = copy[locale];
  const m = messages[locale];
  return (
    <AuthShell
      locale={locale}
      brandContent={
        <div className="login-brand-content">
          <RegisterArt />
          <div className="login-brand-copy">
            <p className="login-eyebrow">{c.eyebrow}</p>
            <p className="login-brand-headline">{c.headline}</p>
            <p className="login-brand-description">{c.description}</p>
          </div>
        </div>
      }
    >
      <div className="login-preview">
        <Link href="/" className="login-home-link">{c.home}</Link>
        <div className="login-controls">
          <form action={setLocale}>
            <div role="group" aria-label={m.language}>
              <Button type="submit" name="locale" value="ar" lang="ar" aria-pressed={locale === "ar"} variant={locale === "ar" ? "primary" : "secondary"}>العربية</Button>
              <Button type="submit" name="locale" value="en" lang="en" aria-pressed={locale === "en"} variant={locale === "en" ? "primary" : "secondary"}>English</Button>
            </div>
          </form>
          <form action={setTheme}>
            <div role="group" aria-label={m.theme}>
              {(["auto", "light", "dark"] as const).map((value) => (
                <Button key={value} type="submit" name="theme" value={value} aria-pressed={theme === value} variant={theme === value ? "primary" : "secondary"}>{m[value]}</Button>
              ))}
            </div>
          </form>
        </div>
        <section className="login-panel" aria-labelledby="register-title">
          <header className="login-heading">
            <p className="u-cap">{c.intro}</p>
            <h1 className="u-h1" id="register-title">{c.title}</h1>
          </header>
          <RegisterForm locale={locale} />
          <div className="register-links">
            <Link href="/programs" className="login-home-link">{c.programs}</Link>
            <Link href="/login" className="login-home-link">{c.login}</Link>
          </div>
        </section>
      </div>
    </AuthShell>
  );
}
