"use client";
import { useEffect, useState } from "react";
import { Alert, Card } from "@/components/ui/primitives";
import { listLearningPlans, type LearningPlanItem } from "@/lib/api/teacher-extras-client";
import type { Locale } from "@/lib/preferences/display";

const copy = {
  ar: { title: "خطط التعلم المخصصة للمتعلمين", empty: "لا توجد خطط تعلم معينة حالياً.", err: "تعذر تحميل خطط التعلم." },
  en: { title: "Assigned learning plans", empty: "No learning plans assigned currently.", err: "Could not load learning plans." },
} as const;

export function TeacherLearningPlans({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [plans, setPlans] = useState<LearningPlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void listLearningPlans(locale)
      .then((data) => {
        if (active) {
          setPlans(data);
          setLoading(false);
        }
      })
      .catch((e) => {
        if (active) {
          setErr(e instanceof Error ? e.message : c.err);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [locale, c.err]);

  if (loading) return null;

  return (
    <Card className="u-portal-card-wrap" style={{ marginTop: 16 }}>
      <h2 className="u-h2">{c.title}</h2>
      {err && <Alert tone="err" title={err} icon="!" />}
      {!plans.length ? (
        <p className="u-bs u-muted" style={{ marginTop: 8 }}>{c.empty}</p>
      ) : (
        <ul className="u-list" style={{ listStyle: "none", margin: "12px 0 0", padding: 0 }}>
          {plans.map((p) => (
            <li key={p.id} className="u-li" style={{ padding: "10px 0", borderBottom: "1px solid var(--line, #e2e8f0)" }}>
              <strong>Plan #{p.id}</strong> — Learner #{p.learner_id} <span className="u-chip brand"><bdi>{p.status}</bdi></span>
              {p.purpose && <p className="u-bs u-muted" style={{ margin: "4px 0 0" }}>{p.purpose}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
