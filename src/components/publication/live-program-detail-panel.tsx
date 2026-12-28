"use client";

import { useEffect, useState } from "react";
import { createMvpClient, minorUnitsToDecimal, type ProgramDetail } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";

const copy = {
  ar: {
    heading: "تفاصيل الباقة التجريبية المباشرة",
    badge: "تجريبي — بدون خصم فعلي",
    duration: "مدة الحصة",
    minutes: "دقيقة",
    lessons: "حصة / شهر",
    month: "شهرياً",
    level: "المستوى",
  },
  en: {
    heading: "Live Pilot Track & Plan",
    badge: "Pilot — charging off",
    duration: "Lesson duration",
    minutes: "min",
    lessons: "lessons / month",
    month: "monthly",
    level: "Level",
  },
} as const;

export function LiveProgramDetailPanel({ slug, locale }: { slug: string; locale: Locale }) {
  const [detail, setDetail] = useState<ProgramDetail | null>(null);

  useEffect(() => {
    let active = true;
    createMvpClient({ locale, timeoutMs: 6000 })
      .getProgram(slug)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch(() => {
        // Keep editorial detail preview intact when API is unreachable.
      });
    return () => {
      active = false;
    };
  }, [slug, locale]);

  if (!detail) return null;
  const c = copy[locale];
  const plan = detail.pricing_plans[0] ?? null;

  return (
    <section aria-labelledby="live-detail-heading" className="program-section live-catalog-section">
      <div className="live-catalog-header">
        <div>
          <h2 id="live-detail-heading" className="u-h2">{c.heading}</h2>
          <p className="u-b live-catalog-sub">{detail.description}</p>
        </div>
        <span className="live-catalog-badge">{c.badge}</span>
      </div>
      <div className="live-catalog-meta">
        <div className="live-catalog-meta-group">
          <span className="live-catalog-meta-item">{c.duration}: {detail.duration_minutes} {c.minutes}</span>
          <span className="live-catalog-meta-item">{c.level}: {detail.level}</span>
          {plan && <span className="live-catalog-meta-item">{plan.lessons_per_month} {c.lessons}</span>}
        </div>
        {plan && (
          <div className="live-catalog-price">
            {minorUnitsToDecimal(plan.unit_amount_minor, plan.fraction_digits)} {plan.currency_code} <span>/ {c.month}</span>
          </div>
        )}
      </div>
    </section>
  );
}
