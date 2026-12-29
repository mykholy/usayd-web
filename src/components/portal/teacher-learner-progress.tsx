"use client";
import { useState, type FormEvent } from "react";
import { Alert, Button, Card } from "@/components/ui/primitives";
import { createMvpClient, type LearnerProgress, type AppNotification } from "@/lib/api/mvp-client";
import { overrideLearningPlan } from "@/lib/api/teacher-extras-client";
import type { Locale } from "@/lib/preferences/display";

const copy = {
  ar: { title: "تقدم المتعلم وتجاوز خطة التعلم", idLbl: "رقم التعريف للطالب (Learner ID)", loadBtn: "عرض التقدم", err: "تعذر جلب التقدم.", overrideTitle: "تجاوز خطة التعلم (Learning Plan Override)", planIdLbl: "رقم خطة التعلم", reasonLbl: "سبب التجاوز / الملاحظات (إلزامي)", overrideBtn: "تنفيذ التجاوز", overrideOk: "تم تنفيذ التجاوز بنجاح.", notifTitle: "إشعارات المعلم", markAll: "تحديد الكل كمقروء", noNotif: "لا توجد إشعارات جديدة." },
  en: { title: "Learner progress & learning plan override", idLbl: "Learner ID", loadBtn: "Load progress", err: "Could not load learner progress.", overrideTitle: "Learning plan override", planIdLbl: "Learning Plan ID", reasonLbl: "Audit Reason / Notes (Mandatory)", overrideBtn: "Submit Override", overrideOk: "Override executed successfully.", notifTitle: "Teacher notifications", markAll: "Mark all read", noNotif: "No notifications found." },
} as const;

export function TeacherLearnerProgress({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [learnerId, setLearnerId] = useState("");
  const [progress, setProgress] = useState<LearnerProgress | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Override state
  const [planId, setPlanId] = useState("");
  const [reason, setReason] = useState("");
  const [overrideFb, setOverrideFb] = useState<{ tone: "ok" | "err"; message: string } | null>(null);

  // Notifications state
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notifLoaded, setNotifLoaded] = useState(false);

  async function loadProgress(e: FormEvent) {
    e.preventDefault();
    if (!learnerId) return;
    setBusy(true);
    setLoadErr(null);
    setProgress(null);
    try {
      const p = await createMvpClient({ locale }).getLearnerProgress(learnerId);
      setProgress(p);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : c.err;
      setLoadErr(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleOverride(e: FormEvent) {
    e.preventDefault();
    if (!planId || !reason.trim()) return;
    setBusy(true);
    setOverrideFb(null);
    try {
      await overrideLearningPlan(planId, { reason }, locale, reason);
      setOverrideFb({ tone: "ok", message: c.overrideOk });
      setReason("");
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Failed override";
      setOverrideFb({ tone: "err", message: msg });
    } finally {
      setBusy(false);
    }
  }

  async function loadNotifs() {
    try {
      const n = await createMvpClient({ locale }).listNotifications();
      const list = Array.isArray(n) ? n : ((n as unknown) as { data?: AppNotification[] })?.data || [];
      setNotifications(list);
      setNotifLoaded(true);
    } catch {
      setNotifications([]);
    }
  }

  async function markRead(id: string) {
    try {
      await createMvpClient({ locale }).markNotificationRead(id);
      setNotifications((cur) => cur.map((item) => (item.id === id ? { ...item, read_at: new Date().toISOString() } : item)));
    } catch {}
  }

  return (
    <div style={{ marginTop: 24, display: "grid", gap: 16 }}>
      <Card className="u-portal-card-wrap">
        <h2 className="u-h2">{c.title}</h2>
        <form onSubmit={loadProgress} style={{ display: "flex", gap: 12, marginTop: 12, alignItems: "flex-end" }}>
          <label className="u-field" style={{ flex: 1 }}>
            {c.idLbl}
            <input className="u-in" value={learnerId} onChange={(e) => setLearnerId(e.target.value)} required />
          </label>
          <Button type="submit" variant="primary" busy={busy}>{c.loadBtn}</Button>
        </form>
        {loadErr && <Alert tone="err" title={loadErr} icon="!" />}
        {progress && (
          <div style={{ marginTop: 12 }}>
            <p><strong>Learner ID:</strong> {progress.learner_id}</p>
            <p><strong>Lessons Recorded:</strong> {progress.totals.lessons_recorded}</p>
            <p><strong>Attendance Rate:</strong> {progress.totals.attendance_rate ?? 0}%</p>
          </div>
        )}
      </Card>

      <Card className="u-portal-card-wrap">
        <h2 className="u-h2">{c.overrideTitle}</h2>
        {overrideFb && <Alert tone={overrideFb.tone} title={overrideFb.message} icon={overrideFb.tone === "ok" ? "✓" : "!"} />}
        <form onSubmit={handleOverride} style={{ display: "grid", gap: 12, marginTop: 12 }}>
          <label className="u-field">
            {c.planIdLbl}
            <input className="u-in" value={planId} onChange={(e) => setPlanId(e.target.value)} required />
          </label>
          <label className="u-field">
            {c.reasonLbl}
            <textarea className="u-in" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} required />
          </label>
          <Button type="submit" variant="accent" busy={busy}>{c.overrideBtn}</Button>
        </form>
      </Card>

      <Card className="u-portal-card-wrap">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 className="u-h2">{c.notifTitle}</h2>
          {!notifLoaded && <Button variant="secondary" size="sm" onClick={loadNotifs}>Load notifications</Button>}
        </div>
        {notifLoaded && (
          <ul style={{ listStyle: "none", padding: 0, marginTop: 12 }}>
            {notifications.length === 0 ? <p className="u-muted">{c.noNotif}</p> : notifications.map((n) => (
              <li key={n.id} style={{ padding: "8px 0", borderBottom: "1px solid rgba(0,0,0,0.1)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <strong>{locale === "ar" ? n.title_ar : n.title_en}</strong>
                  <p style={{ margin: 0, fontSize: "0.9rem" }}>{locale === "ar" ? n.body_ar : n.body_en}</p>
                </div>
                {!n.read_at && <Button size="sm" variant="ghost" onClick={() => markRead(n.id)}>Mark read</Button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
