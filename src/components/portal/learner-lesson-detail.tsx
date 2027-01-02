"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LearnerReport, type LearnerReportState } from "@/components/journey/learner-report";
import { LessonDetailPanel, type LessonDetailState } from "@/components/journey/lesson-detail-panel";
import { Alert, Button, Card, SelectField, StatusChip } from "@/components/ui/primitives";
import { createIdempotencyKey, createMvpClient, safeHttpsUrl, type AvailableSlot, type LessonAttendance, type LessonJoin } from "@/lib/api/mvp-client";
import { createStudentExtrasClient } from "@/lib/api/student-extras-client";
import type { Locale } from "@/lib/preferences/display";
import { formatLocalDateTime, resolveUserTimezone } from "@/lib/preferences/timezone";
import { classifyPortalError, mapLearnerReportState, mapLessonDetailState, portalErrorMessage, toPanelKind } from "./portal-mappers";

const copy = {
  ar: { back: "العودة", h: "تفاصيل الحصة والتقرير", check: "التحقق من نافذة الدخول", open: "فتح رابط الحصة الآمن", ready: "النافذة مفتوحة.", blocked: "النافذة مغلقة.", unsafe: "رابط غير آمن.", reload: "تحديث", cancel: "إلغاء الحجز", cancelled: "تم إلغاء الحجز وإتاحة الموعد.", resched: "إعادة الجدولة", newSlot: "اختر موعداً بديلاً", reschedOk: "تم إعادة جدولة الحصة.", att: "الحضور", lk: "غرفة LiveKit جاهزة (التسجيل معطّل)." },
  en: { back: "Back", h: "Lesson details & report", check: "Check join window", open: "Open secure meeting link", ready: "Join window open.", blocked: "Join window closed.", unsafe: "HTTPS URL required.", reload: "Refresh", cancel: "Cancel booking", cancelled: "Booking cancelled and slot released.", resched: "Reschedule", newSlot: "Choose a replacement slot", reschedOk: "Lesson rescheduled.", att: "Attendance", lk: "LiveKit room ready (recording disabled)." },
} as const;
export function LearnerLessonDetail({ lessonId, locale, timezone }: { lessonId: string; locale: Locale; timezone?: string }) {
  const c = copy[locale];
  const [detail, setDetail] = useState<LessonDetailState>({ kind: "loading" }), [report, setReport] = useState<LearnerReportState>({ kind: "loading" });
  const [join, setJoin] = useState<LessonJoin | null>(null), [att, setAtt] = useState<LessonAttendance | null>(null), [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [userTz, setUserTz] = useState<string>(() => resolveUserTimezone(timezone));
  const [newSlotId, setNewSlotId] = useState(""), [joining, setJoining] = useState(false), [busy, setBusy] = useState(false), [tick, setTick] = useState(0);
  const [fb, setFb] = useState<{ tone: "ok" | "warn" | "err" | "lock"; message: string } | null>(null);
  const reload = useCallback(() => { setDetail({ kind: "loading" }); setReport({ kind: "loading" }); setFb(null); setTick((k) => k + 1); }, []);
  useEffect(() => {
    let active = true; const cl = createMvpClient({ locale }); const ex = createStudentExtrasClient({ locale });
    const now = new Date(), to = new Date(now.getTime() + 14 * 86400000);
    void Promise.allSettled([ex.getLessonDetail(lessonId), cl.getLessonReport(lessonId), cl.getLessonAttendance(lessonId), cl.listAvailableSlots({ from: now.toISOString(), to: to.toISOString() }), cl.getPreferences()]).then(([dr, rr, ar, sr, pr]) => {
      if (!active) return;
      const tz = pr.status === "fulfilled" ? resolveUserTimezone(pr.value.timezone_id) : resolveUserTimezone(timezone);
      setUserTz(tz);
      if (dr.status === "fulfilled") {
        const d = dr.value;
        setDetail(mapLessonDetailState({ id: String(d.booking_id), learner_id: String(d.learner_id), teacher_id: String(d.teacher_id), slot_id: "", program_id: "", subscription_id: null, starts_at: d.starts_at, ends_at: d.ends_at, status: d.status, meeting_url: d.meeting_url }, null, locale, tz));
      } else {
        const k = classifyPortalError(dr.reason);
        if (k === "notFound") { setDetail({ kind: "empty" }); }
        else { const pk = toPanelKind(k); setDetail({ kind: pk }); setFb({ tone: pk === "denied" ? "lock" : "err", message: portalErrorMessage(locale, dr.reason) }); }
      }
      if (rr.status === "fulfilled") setReport(mapLearnerReportState(rr.value, locale));
      else { const k = classifyPortalError(rr.reason); setReport({ kind: k === "notFound" ? "awaiting" : toPanelKind(k) }); }
      setAtt(ar.status === "fulfilled" ? ar.value : null);
      if (sr.status === "fulfilled") { setSlots(sr.value.data); setNewSlotId((cur) => cur || sr.value.data[0]?.id || ""); }
    });
    return () => { active = false; };
  }, [lessonId, locale, timezone, tick]);

  async function onCheck() {
    setJoining(true); setFb(null);
    try {
      const r = await createMvpClient({ locale }).joinLesson(lessonId);
      setJoin(r);
      const okUrl = !!safeHttpsUrl(r.meeting_url);
      setFb(r.can_join ? { tone: okUrl || r.livekit ? "ok" : "warn", message: r.livekit ? c.lk : okUrl ? c.ready : c.unsafe } : { tone: "warn", message: `${c.blocked} (${r.window_status})` });
    } catch (e) { setFb({ tone: toPanelKind(classifyPortalError(e)) === "denied" ? "lock" : "err", message: portalErrorMessage(locale, e) }); }
    finally { setJoining(false); }
  }
  async function onCancel() {
    setBusy(true); setFb(null);
    try { await createMvpClient({ locale }).cancelBooking(lessonId, createIdempotencyKey()); setFb({ tone: "ok", message: c.cancelled }); setTick((k) => k + 1); }
    catch (e) { setFb({ tone: "err", message: portalErrorMessage(locale, e) }); } finally { setBusy(false); }
  }
  async function onReschedule() {
    if (!newSlotId) return;
    setBusy(true); setFb(null);
    try { await createMvpClient({ locale }).rescheduleBooking(lessonId, Number(newSlotId), createIdempotencyKey()); setFb({ tone: "ok", message: c.reschedOk }); setTick((k) => k + 1); }
    catch (e) { setFb({ tone: "err", message: portalErrorMessage(locale, e) }); } finally { setBusy(false); }
  }

  const url = join?.can_join ? safeHttpsUrl(join.meeting_url) : null;
  return <div className="u-portal-stack">
    <header className="u-portal-header"><Link className="u-btn g u-portal-link-row" href="/learner" style={{ alignSelf: "flex-start" }}>{c.back}</Link><h1 className="u-h1">{c.h}</h1></header>
    {fb && <Alert tone={fb.tone} title={fb.message} icon={fb.tone === "ok" ? "✓" : "!"} />}
    <div className="u-split">
      <div className="u-portal-stack">
        <LessonDetailPanel locale={locale} state={detail} />
        {att && <Card className="u-portal-card-wrap"><StatusChip tone={att.status === "absent" ? "warn" : "ok"} icon="●">{c.att}: {att.status}</StatusChip>{att.notes && <p className="u-bs u-muted">{att.notes}</p>}</Card>}
        {join?.livekit && <Card className="u-portal-card-wrap"><p className="u-bs"><strong>LiveKit:</strong> <bdi>{join.livekit.room}</bdi> · <bdi>{join.livekit.url}</bdi></p></Card>}
        <Card className="u-portal-card-wrap"><div className="u-portal-actions">
          <Button variant="primary" busy={joining} disabled={detail.kind !== "ready"} onClick={() => void onCheck()}>{c.check}</Button>
          <Button variant="secondary" disabled={joining || busy} onClick={reload}>{c.reload}</Button>
          <Button variant="danger" busy={busy} disabled={detail.kind !== "ready"} onClick={() => void onCancel()}>{c.cancel}</Button>
          {url && <a className="u-btn a u-portal-link-row" href={url} target="_blank" rel="noopener noreferrer">{c.open}</a>}
        </div>
        {slots.length > 0 && <div className="u-portal-quote-form" style={{ marginTop: 12 }}>
          <SelectField label={c.newSlot} value={newSlotId} onChange={(e) => setNewSlotId(e.target.value)}>{slots.map((s) => <option key={s.id} value={s.id}>{formatLocalDateTime(s.starts_at, locale, userTz)}</option>)}</SelectField>
          <Button variant="secondary" busy={busy} disabled={detail.kind !== "ready"} onClick={() => void onReschedule()}>{c.resched}</Button>
        </div>}</Card>
      </div>
      <LearnerReport locale={locale} state={report} />
    </div>
  </div>;
}
