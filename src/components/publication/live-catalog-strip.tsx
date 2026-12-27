"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createMvpClient, minorUnitsToDecimal, type PricingPlan, type Program } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";

const copy = {
  ar: {
    heading: "الباقات والبرامج التجريبية المتاحة حالياً (السوق المصري)",
    subtitle: "بيانات مباشرة من واجهة البرمجة المعتمدة للتجربة المغلقة (لا يوجد تحصيل فعلي).",
    minutes: "دقيقة",
    lessons: "حصة / شهر",
    month: "شهرياً",
    view: "استعراض المسار",
    badge: "تجريبي — بدون خصم فعلي",
  },
  en: {
    heading: "Live Pilot Catalogue & Plans (Egypt Market)",
    subtitle: "Loaded directly from the staging API for closed-pilot verification (no live charging).",
    minutes: "min",
    lessons: "lessons / month",
    month: "monthly",
    view: "View track",
    badge: "Pilot — charging off",
  },
} as const;

type CatalogState = { programs: Program[]; plans: PricingPlan[] } | null;

export function LiveCatalogStrip({ locale }: { locale: Locale }) {
  const [catalog, setCatalog] = useState<CatalogState>(null);

  useEffect(() => {
    let active = true;
    const client = createMvpClient({ locale, timeoutMs: 6000 });
    Promise.all([client.listPrograms(), client.listPricing()])
      .then(([progRes, priceRes]) => {
        if (!active || progRes.data.length === 0) return;
        setCatalog({ programs: progRes.data, plans: priceRes.data });
      })
      .catch(() => {
        // Offline / preview builds keep the editorial tracks untouched.
      });
    return () => {
      active = false;
    };
  }, [locale]);

  if (!catalog) return null;
  const c = copy[locale];
  const plansBySlug = new Map(catalog.plans.map((p) => [p.program_slug, p]));

  return (
    <section aria-labelledby="live-catalog-heading" className="program-section live-catalog-section">
      <div className="live-catalog-header">
        <div>
          <h2 id="live-catalog-heading" className="u-h2">{c.heading}</h2>
          <p className="u-b live-catalog-sub">{c.subtitle}</p>
        </div>
        <span className="live-catalog-badge">{c.badge}</span>
      </div>
      <ul className="live-catalog-grid">
        {catalog.programs.map((program) => {
          const plan = plansBySlug.get(program.slug);
          const price = plan ? `${minorUnitsToDecimal(plan.unit_amount_minor, plan.fraction_digits)} ${plan.currency_code}` : null;
          return (
            <li key={program.slug} className="live-catalog-card">
              <div className="live-catalog-card-top">
                <h3 className="u-h3">{program.title}</h3>
                <p className="u-b">{program.summary}</p>
              </div>
              <div className="live-catalog-meta">
                <div className="live-catalog-meta-group">
                  <span className="live-catalog-meta-item">{program.duration_minutes} {c.minutes}</span>
                  {plan && <span className="live-catalog-meta-item">{plan.lessons_per_month} {c.lessons}</span>}
                </div>
                {price && <div className="live-catalog-price">{price} <span>/ {c.month}</span></div>}
              </div>
              <Link className="u-btn s live-catalog-link" href={`/programs/${program.slug}`}>
                {c.view}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
