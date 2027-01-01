import Link from "next/link";
import type { Locale } from "@/lib/preferences/display";
import type { Market, PricingPlan, Program } from "@/lib/api/mvp-client";
import "../../styles/public-pages.css";

type PricingPageProps = {
  locale: Locale;
  markets: Market[];
  plans: PricingPlan[];
  programs: Program[];
};

const copy = {
  ar: {
    eyebrow: "الباقات والأسعار",
    title: "خطط تعلم مرنة ومدروسة",
    subtitle: "نعمل على تجهيز أسعار وباقات تناسب مختلف الاحتياجات بأسعار عادلة وشفافة.",
    marketsTitle: "الأسواق المدعومة",
    plansTitle: "الباقات المتاحة",
    programsTitle: "البرامج التعليمية",
    waitlistNotice: "المنصة في وضع الإطلاق التحضيري (Prelaunch). الحجز ودفع الاشتراكات غير مفعلين حالياً في الإنتاج الحقيقي.",
    waitlistCta: "الانضمام لقائمة الانتظار",
    home: "الرئيسية",
  },
  en: {
    eyebrow: "Pricing & Plans",
    title: "Flexible Learning Plans",
    subtitle: "We are preparing fair and transparent pricing plans tailored to diverse learning journeys.",
    marketsTitle: "Supported Markets",
    plansTitle: "Available Plans",
    programsTitle: "Educational Programs",
    waitlistNotice: "The platform is in prelaunch mode. Live payments and bookings are currently disabled in production.",
    waitlistCta: "Join Waitlist",
    home: "Home",
  },
} as const;

export function PricingPage({ locale, markets, plans, programs }: PricingPageProps) {
  const c = copy[locale];
  return (
    <div className="public-page">
      <div className="public-hero">
        <p className="public-eyebrow">{c.eyebrow}</p>
        <h1 className="public-title">{c.title}</h1>
        <p className="public-subtitle">{c.subtitle}</p>
      </div>

      <div className="public-notice" role="status">
        <p>{c.waitlistNotice}</p>
      </div>

      {markets.length > 0 && (
        <section aria-labelledby="markets-heading" style={{ marginTop: "40px" }}>
          <h2 className="u-h2" id="markets-heading" style={{ marginBottom: "20px" }}>{c.marketsTitle}</h2>
          <div className="public-grid">
            {markets.map((m) => (
              <div key={m.code} className="public-card">
                <div>
                  <h3>{locale === "ar" ? m.name_ar : m.name_en}</h3>
                  <p>{m.currency_code} ({m.default_timezone})</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="pricing-plans-heading" style={{ marginTop: "40px" }}>
        <h2 className="u-h2" id="pricing-plans-heading" style={{ marginBottom: "20px" }}>{c.plansTitle}</h2>
        {plans.length === 0 ? (
          <p className="u-b" style={{ color: "var(--tx2)" }}>
            {locale === "ar" ? "لا توجد باقات منشورة حالياً." : "No pricing plans published yet."}
          </p>
        ) : (
          <div className="public-grid">
            {plans.map((plan) => (
              <div key={plan.code} className="public-card">
                <div>
                  <h3>{plan.name || plan.code}</h3>
                  <p>
                    {plan.unit_amount_minor / Math.pow(10, plan.fraction_digits)} {plan.currency_code} /{" "}
                    {plan.billing_period === "monthly"
                      ? (locale === "ar" ? "شهرياً" : "monthly")
                      : plan.billing_period === "annual"
                        ? (locale === "ar" ? "سنوياً" : "annual")
                        : plan.billing_period}
                  </p>
                  <p style={{ fontSize: "0.85rem" }}>
                    {locale === "ar" ? `الحصص شهرياً: ${plan.lessons_per_month}` : `Lessons/month: ${plan.lessons_per_month}`}
                  </p>
                </div>
                <Link href="/register" className="public-cta">{c.waitlistCta}</Link>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="programs-heading" style={{ marginTop: "40px" }}>
        <h2 className="u-h2" id="programs-heading" style={{ marginBottom: "20px" }}>{c.programsTitle}</h2>
        {programs.length === 0 ? (
          <p className="u-b" style={{ color: "var(--tx2)" }}>
            {locale === "ar" ? "لا توجد برامج منشورة حالياً." : "No educational programs published yet."}
          </p>
        ) : (
          <div className="public-grid">
            {programs.map((prog) => (
              <div key={prog.id} className="public-card">
                <div>
                  <h3>{prog.title}</h3>
                  <p>{prog.summary}</p>
                  <p style={{ fontSize: "0.85rem" }}>
                    {locale === "ar" ? `المدة: ${prog.duration_minutes} دقيقة` : `Duration: ${prog.duration_minutes} mins`}
                  </p>
                </div>
                <Link href={`/programs/${prog.slug}`} className="public-cta">
                  {locale === "ar" ? "استكشف البرنامج" : "Explore Program"}
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
