"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { LessonAgenda } from "@/components/journey/lesson-agenda";
import { Alert, Button, Card, TextField } from "@/components/ui/primitives";
import { createIdempotencyKey, createMvpClient, normalizeUtcIso, type AvailableSlot, type Booking } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { classifyPortalError, mapBookingStatus, portalErrorMessage, toPanelKind } from "./portal-mappers";

const copy = {
  ar: { title: "جدول المعلم", sub: "اعرض حصصك القادمة وانتقل لتحرير تقاريرها.", reload: "تحديث الجدول", list: "إدارة تقارير الحصص", empty: "لا توجد حصص مجدولة حاليًا.", edit: "تحرير التقرير", denied: "يتطلب هذا القسم حساب معلم.", avail: "أوقات التفرّغ", addSlot: "إضافة موعد متاح", startLbl: "البداية (UTC ISO)", endLbl: "النهاية (UTC ISO)", delSlot: "حذف", noSlots: "لا توجد مواعيد متاحة مضافة.", attOk: "تم تسجيل الحضور وإكمال الحصة.", present: "حاضر", late: "متأخر", absent: "غائب" },
  en: { title: "Teacher schedule", sub: "Review assigned lessons and open report editors.", reload: "Reload schedule", list: "Lesson reports", empty: "No lessons are scheduled right now.", edit: "Edit report", denied: "A teacher session is required for this workspace.", avail: "Availability slots", addSlot: "Add open slot", startLbl: "Starts (UTC ISO)", endLbl: "Ends (UTC ISO)", delSlot: "Delete", noSlots: "No availability slots added yet.", attOk: "Attendance saved and lesson completed.", present: "Present", late: "Late", absent: "Absent" },
} as const;

type Load = { status: "loading" } | { status: "error"; kind: ReturnType<typeof classifyPortalError>; message: string } | { status: "ready"; bookings: Booking[] };

export function TeacherSchedule({ locale, timezone = "UTC" }: { locale: Locale; timezone?: string }) {
  const c = copy[locale];
  const [state, setState] = useState<Load>({ status: "loading" }), [tick, setTick] = useState(0), [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [startsAt, setStartsAt] = useState(""), [endsAt, setEndsAt] = useState(""), [busy, setBusy] = useState(false);
  const [fb, setFb] = useState<{ tone: "ok" | "err"; message: string } | null>(null);
  const reload = useCallback(() => { setState({ status: "loading" }); setFb(null); setTick((k) => k + 1); }, []);
  useEffect(() => {
    let active = true; const cl = createMvpClient({ locale });
    void cl.listBookings().then(
      async (r) => {
        const av = await cl.listTeacherAvailability().then((x) => x.data).catch(() => [] as AvailableSlot[]);
        if (active) { setSlots(av); setState({ status: "ready", bookings: r.data }); }
      },
      (e) => { if (active) setState({ status: "error", kind: classifyPortalError(e), message: portalErrorMessage(locale, e) }); },
    );
    return () => { active = false; };
  }, [locale, tick]);

  async function onAddSlot(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!startsAt.trim() || !endsAt.trim()) return;
    setBusy(true); setFb(null);
    try {
      const s = await createMvpClient({ locale }).createTeacherAvailability({ starts_at: startsAt.trim(), ends_at: endsAt.trim() }, createIdempotencyKey());
      setSlots((cur) => [...cur, s]); setStartsAt(""); setEndsAt("");
    } catch (err) { setFb({ tone: "err", message: portalErrorMessage(locale, err) }); } finally { setBusy(false); }
  }
  async function onDelSlot(id: string) {
    setBusy(true); setFb(null);
    try { await createMvpClient({ locale }).deleteTeacherAvailability(id); setSlots((cur) => cur.filter((s) => s.id !== id)); }
    catch (err) { setFb({ tone: "err", message: portalErrorMessage(locale, err) }); } finally { setBusy(false); }
  }
  async function onAttendance(bookingId: string, status: "present" | "late" | "absent") {
    setBusy(true); setFb(null);
    try { await createMvpClient({ locale }).recordLessonAttendance(bookingId, { status }, createIdempotencyKey()); setFb({ tone: "ok", message: c.attOk }); setTick((k) => k + 1); }
    catch (err) { setFb({ tone: "err", message: portalErrorMessage(locale, err) }); } finally { setBusy(false); }
  }

  const agenda = state.status !== "ready"
    ? { kind: state.status === "loading" ? "loading" as const : toPanelKind(state.kind) }
    : { kind: "ready" as const, timezone, entries: state.bookings.flatMap((b) => { const s = normalizeUtcIso(b.starts_at), e = normalizeUtcIso(b.ends_at); return s && e ? [{ id: b.id, title: locale === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`, startsAtUtc: s, endsAtUtc: e, status: mapBookingStatus(b.status) }] : []; }) };

  return <div className="u-portal-stack">
    <header className="u-portal-header">
      <h1 className="u-h1">{c.title}</h1><p className="u-bs u-muted">{c.sub}</p>
      <div className="u-portal-actions"><Button variant="secondary" onClick={reload}>{c.reload}</Button></div>
    </header>
    {fb && <Alert tone={fb.tone} title={fb.message} icon={fb.tone === "ok" ? "✓" : "!"} />}
    {state.status === "error" && <Alert tone={toPanelKind(state.kind) === "denied" ? "lock" : "err"} title={state.message} icon="!">{toPanelKind(state.kind) === "denied" && <p className="u-bs">{c.denied}</p>}</Alert>}
    <LessonAgenda locale={locale} state={agenda} />
    {state.status === "ready" && (
      <>
        <Card className="u-portal-card-wrap">
          <h2 className="u-h2">{c.list}</h2>
          {!state.bookings.length ? <p className="u-bs u-muted">{c.empty}</p> : (
            <ul className="u-list" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {state.bookings.map((b) => (
                <li key={b.id} className="u-li u-portal-booking-item">
                  <div><strong>{locale === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`}</strong><p className="u-cap"><bdi>{b.starts_at}</bdi> · <bdi>{b.status}</bdi></p></div>
                  <div className="u-portal-actions">
                    <Button variant="secondary" disabled={busy || b.status === "cancelled"} onClick={() => void onAttendance(b.id, "present")}>{c.present}</Button>
                    <Button variant="secondary" disabled={busy || b.status === "cancelled"} onClick={() => void onAttendance(b.id, "late")}>{c.late}</Button>
                    <Button variant="secondary" disabled={busy || b.status === "cancelled"} onClick={() => void onAttendance(b.id, "absent")}>{c.absent}</Button>
                    <Link className="u-btn p u-portal-link-row" href={`/teacher/lessons/${encodeURIComponent(b.id)}/report`}>{c.edit}</Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="u-portal-card-wrap">
          <h2 className="u-h2">{c.avail}</h2>
          <form className="u-portal-quote-form" onSubmit={(e) => void onAddSlot(e)}>
            <TextField label={c.startLbl} placeholder="2026-12-30T10:00:00Z" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            <TextField label={c.endLbl} placeholder="2026-12-30T10:45:00Z" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            <Button type="submit" variant="primary" busy={busy}>{c.addSlot}</Button>
          </form>
          {!slots.length ? <p className="u-bs u-muted" style={{ marginTop: 8 }}>{c.noSlots}</p> : (
            <ul className="u-list" style={{ listStyle: "none", margin: "12px 0 0", padding: 0 }}>{slots.map((s) => (
              <li key={s.id} className="u-li u-portal-booking-item">
                <span><bdi>{s.starts_at}</bdi> → <bdi>{s.ends_at}</bdi> · <bdi>{s.status}</bdi></span>
                <Button variant="danger" disabled={busy || s.status !== "open"} onClick={() => void onDelSlot(s.id)}>{c.delSlot}</Button>
              </li>
            ))}</ul>
          )}
        </Card>
      </>
    )}
  </div>;
}
