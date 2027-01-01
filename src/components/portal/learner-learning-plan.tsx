"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Card, TextField } from "@/components/ui/primitives";
import { createIdempotencyKey } from "@/lib/api/mvp-client";
import { createStudentExtrasClient, type LearningPlan } from "@/lib/api/student-extras-client";
import type { Locale } from "@/lib/preferences/display";
import { portalErrorMessage } from "./portal-mappers";

const copy = {
  ar: {
    title: "خطة التعلم والأهداف",
    sub: "عرض وتحديث خطة التعلم الشخصية والأهداف الأكاديمية.",
    noPlan: "لا توجد خطة تعلم مسجلة حالياً.",
    planTitle: "عنوان الخطة",
    status: "الحالة",
    level: "المستوى المنهجي",
    goals: "الأهداف والملاحظات",
    notes: "ملاحظات المعلم",
    save: "حفظ التعديلات",
    ok: "تم تحديث خطة التعلم بنجاح.",
    loading: "جاري التحميل...",
    reload: "تحديث",
  },
  en: {
    title: "Learning Plan & Goals",
    sub: "View and update your personalized learning plan and academic goals.",
    noPlan: "No active learning plan recorded at this time.",
    planTitle: "Plan Title",
    status: "Status",
    level: "Curriculum Level",
    goals: "Learning Goals & Objectives",
    notes: "Teacher Notes",
    save: "Save Changes",
    ok: "Learning plan updated successfully.",
    loading: "Loading learning plan...",
    reload: "Reload",
  },
} as const;

export function LearnerLearningPlan({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState<LearningPlan | null>(null);
  const [goals, setGoals] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fb, setFb] = useState<{ tone: "ok" | "warn" | "err"; message: string } | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => { setLoading(true); setErr(null); setTick((k) => k + 1); }, []);

  useEffect(() => {
    let active = true;
    const cl = createStudentExtrasClient({ locale });
    void cl.listLearningPlans().then((list) => {
      if (!active) return;
      const activePlan = list.find((p) => p.status === "active") ?? list[0] ?? null;
      if (activePlan) {
        setPlan(activePlan);
        setGoals(activePlan.goals ?? "");
        setNotes(activePlan.notes ?? "");
      } else {
        setPlan(null);
      }
      setErr(null);
      setLoading(false);
    }).catch((e) => {
      if (!active) return;
      setLoading(false);
      setErr(portalErrorMessage(locale, e));
    });
    return () => { active = false; };
  }, [locale, tick]);

  async function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!plan) return;
    setBusy(true);
    setFb(null);
    try {
      const cl = createStudentExtrasClient({ locale });
      const updated = await cl.updateLearningPlan(plan.id, {
        title: plan.title,
        status: plan.status,
        goals,
        notes,
        expected_revision: plan.revision ?? 0,
      }, createIdempotencyKey());
      setPlan(updated);
      setFb({ tone: "ok", message: c.ok });
    } catch (e2) {
      setFb({ tone: "err", message: portalErrorMessage(locale, e2) });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="u-portal-stack"><p className="u-muted">{c.loading}</p></div>;

  return (
    <div className="u-portal-stack">
      <header className="u-portal-header">
        <h1 className="u-h1">{c.title}</h1>
        <p className="u-bs u-muted">{c.sub}</p>
      </header>
      {err && <Alert tone="err" title={err} icon="!" />}
      {fb && <Alert tone={fb.tone} title={fb.message} icon={fb.tone === "ok" ? "✓" : "!"} />}

      {!plan ? (
        <Card className="u-portal-card-wrap">
          <p className="u-muted u-bs">{c.noPlan}</p>
          <Button variant="secondary" onClick={reload} style={{ marginTop: "1rem" }}>{c.reload}</Button>
        </Card>
      ) : (
        <Card className="u-portal-card-wrap">
          <form className="u-portal-quote-form" onSubmit={(e) => void onSave(e)}>
            <div>
              <label className="u-label">{c.planTitle}</label>
              <p className="u-bs" style={{ fontWeight: 600 }}>{plan.title}</p>
            </div>
            <div>
              <label className="u-label">{c.status}</label>
              <p className="u-bs"><span className="u-badge">{plan.status}</span></p>
            </div>
            {plan.curriculum_level && (
              <div>
                <label className="u-label">{c.level}</label>
                <p className="u-bs">{plan.curriculum_level}</p>
              </div>
            )}

            <TextField
              label={c.goals}
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              placeholder={locale === "ar" ? "أدخل أهدافك التعليمية..." : "Enter your learning goals..."}
            />

            <TextField
              label={c.notes}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={locale === "ar" ? "ملاحظات المعلم..." : "Teacher notes..."}
            />

            <div className="u-portal-actions">
              <Button type="submit" variant="primary" busy={busy}>{c.save}</Button>
              <Button type="button" variant="secondary" onClick={reload}>{c.reload}</Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
