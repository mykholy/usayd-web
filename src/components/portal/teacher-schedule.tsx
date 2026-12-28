"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { LessonAgenda } from "@/components/journey/lesson-agenda";
import { Alert, Button, Card, SelectField } from "@/components/ui/primitives";
import { createIdempotencyKey, createMvpClient, normalizeUtcIso, type AvailableSlot, type Booking } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { addMinutesUtcIso, formatLocalDateTime, localInputToUtcIso, resolveUserTimezone } from "@/lib/preferences/timezone";
import { classifyPortalError, mapBookingStatus, portalErrorMessage, toPanelKind } from "./portal-mappers";

const copy = {
  ar: { title: "جدول المعلم", sub: "اعرض حصصك القادمة وانتقل لتحرير تقاريرها.", reload: "تحديث الجدول", list: "إدارة تقارير الحصص", empty: "لا توجد حصص مجدولة حاليًا.", edit: "تحرير التقرير", denied: "يتطلب هذا القسم حساب معلم.", avail: "أوقات التفرّغ", addSlot: "إضافة موعد متاح", startLbl: "وقت البداية (بالتوقيت المحلي)", durLbl: "المدة", minOpt: "دقيقة", invalidTime: "اختر تاريخًا ووقتًا صالحين.", delSlot: "حذف", noSlots: "لا توجد مواعيد متاحة مضافة.", availErr: "تعذر تحميل أوقات التفرّغ.", attOk: "تم تسجيل الحضور وإكمال الحصة.", present: "حاضر", late: "متأخر", absent: "غائب", excused: "بعذر", classroom: "غرفة الفصل" },
  en: { title: "Teacher schedule", sub: "Review assigned lessons and open report editors.", reload: "Reload schedule", list: "Lesson reports", empty: "No lessons are scheduled right now.", edit: "Edit report", denied: "A teacher session is required for this workspace.", avail: "Availability slots", addSlot: "Add open slot", startLbl: "Start date & time (local)", durLbl: "Duration", minOpt: "min", invalidTime: "Choose a valid date and time.", delSlot: "Delete", noSlots: "No availability slots added yet.", availErr: "Could not load availability slots.", attOk: "Attendance saved and lesson completed.", present: "Present", late: "Late", absent: "Absent", excused: "Excused", classroom: "Classroom" },
} as const;

type Load = { status: "loading" } | { status: "error"; kind: ReturnType<typeof classifyPortalError>; message: string } | { status: "ready"; bookings: Booking[] };

/**
 * TeacherSchedule component (USYD-533): Manages teacher schedule, availability slots, attendance, and classroom links.
 */
export function TeacherSchedule({ locale, timezone }: { locale: Locale; timezone?: string }) {
  const c = copy[locale];
  const [state, setState] = useState<Load>({ status: "loading" }), [tick, setTick] = useState(0);
  const [slots, setSlots] = useState<AvailableSlot[]>([]), [availErr, setAvailErr] = useState<string | null>(null);
  const [userTz, setUserTz] = useState<string>(() => resolveUserTimezone(timezone));
  const [startLocal, setStartLocal] = useState(""), [durationMin, setDurationMin] = useState("45"), [busy, setBusy] = useState(false);
  const [fb, setFb] = useState<{ tone: "ok" | "err"; message: string } | null>(null);
  const reload = useCallback(() => { setState({ status: "loading" }); setAvailErr(null); setFb(null); setTick((k) => k + 1); }, []);
  useEffect(() => {
    let active = true; const cl = createMvpClient({ locale });
    void cl.listBookings().then(
      async (r) => {
        const [avRes, prefRes] = await Promise.allSettled([cl.listTeacherAvailability(), cl.getPreferences()]);
        if (!active) return;
        if (avRes.status === "fulfilled") { setSlots(avRes.value.data); setAvailErr(null); }
        else { setSlots([]); setAvailErr(`${c.availErr} (${portalErrorMessage(locale, avRes.reason)})`); }
        if (prefRes.status === "fulfilled") setUserTz(resolveUserTimezone(prefRes.value.timezone_id));
        else setUserTz(resolveUserTimezone(timezone));
        setState({ status: "ready", bookings: r.data });
      },
      (e) => { if (active) setState({ status: "error", kind: classifyPortalError(e), message: portalErrorMessage(locale, e) }); },
    );
    return () => { active = false; };
  }, [locale, timezone, tick, c.availErr]);

  async function onAddSlot(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const startsAt = localInputToUtcIso(startLocal);
    const endsAt = startsAt ? addMinutesUtcIso(startsAt, Number(durationMin)) : null;
    if (!startsAt || !endsAt) { setFb({ tone: "err", message: c.invalidTime }); return; }
    setBusy(true); setFb(null);
    try {
      const s = await createMvpClient({ locale }).createTeacherAvailability({ starts_at: startsAt, ends_at: endsAt }, createIdempotencyKey());
      setSlots((cur) => [...cur, s]); setStartLocal("");
    } catch (err) { setFb({ tone: "err", message: portalErrorMessage(locale, err) }); } finally { setBusy(false); }
  }
  async function onDelSlot(id: string) {
    setBusy(true); setFb(null);
    try { await createMvpClient({ locale }).deleteTeacherAvailability(id); setSlots((cur) => cur.filter((s) => s.id !== id)); }
    catch (err) { setFb({ tone: "err", message: portalErrorMessage(locale, err) }); } finally { setBusy(false); }
  }
  async function onAttendance(bookingId: string, status: "present" | "late" | "absent" | "excused") {
    setBusy(true); setFb(null);
    try { await createMvpClient({ locale }).recordLessonAttendance(bookingId, { status }, createIdempotencyKey()); setFb({ tone: "ok", message: c.attOk }); setTick((k) => k + 1); }
    catch (err) { setFb({ tone: "err", message: portalErrorMessage(locale, err) }); } finally { setBusy(false); }
  }

  const agenda = state.status !== "ready"
    ? { kind: state.status === "loading" ? "loading" as const : toPanelKind(state.kind) }
    : { kind: "ready" as const, timezone: userTz, entries: state.bookings.flatMap((b) => { const s = normalizeUtcIso(b.starts_at), e = normalizeUtcIso(b.ends_at); return s && e ? [{ id: b.id, title: locale === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`, startsAtUtc: s, endsAtUtc: e, status: mapBookingStatus(b.status) }] : []; }) };

  return <div className="u-portal-stack">
    <header className="u-portal-header">
      <h1 className="u-h1">{c.title}</h1><p className="u-bs u-muted">{c.sub}</p>
      <div className="u-portal-actions"><Button variant="secondary" onClick={reload}>{c.reload}</Button><span className="u-chip brand"><bdi>{userTz}</bdi></span></div>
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
                  <div><strong>{locale === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`}</strong><p className="u-cap u-muted"><bdi>{formatLocalDateTime(b.starts_at, locale, userTz)}</bdi> · <bdi>{b.status}</bdi></p></div>
                  <div className="u-portal-actions">
                    <Button variant="secondary" disabled={busy || b.status === "cancelled"} onClick={() => void onAttendance(b.id, "present")}>{c.present}</Button>
                    <Button variant="secondary" disabled={busy || b.status === "cancelled"} onClick={() => void onAttendance(b.id, "late")}>{c.late}</Button>
                    <Button variant="secondary" disabled={busy || b.status === "cancelled"} onClick={() => void onAttendance(b.id, "absent")}>{c.absent}</Button>
                    <Button variant="secondary" disabled={busy || b.status === "cancelled"} onClick={() => void onAttendance(b.id, "excused")}>{c.excused}</Button>
                    {b.status !== "cancelled" && (
                      <Link className="u-btn g u-portal-link-row" href={`/classroom/${encodeURIComponent(b.id)}`}>{c.classroom}</Link>
                    )}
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
            <label className="u-field" htmlFor="teacher-slot-start">
              {c.startLbl}
              <input id="teacher-slot-start" className="u-in" type="datetime-local" value={startLocal} onChange={(e) => setStartLocal(e.target.value)} required />
            </label>
            <SelectField label={c.durLbl} value={durationMin} onChange={(e) => setDurationMin(e.target.value)}>
              <option value="30">30 {c.minOpt}</option>
              <option value="45">45 {c.minOpt}</option>
              <option value="60">60 {c.minOpt}</option>
            </SelectField>
            <Button type="submit" variant="primary" busy={busy}>{c.addSlot}</Button>
          </form>
          {availErr ? <Alert tone="err" title={availErr} icon="!" /> : !slots.length ? <p className="u-bs u-muted" style={{ marginTop: 8 }}>{c.noSlots}</p> : (
            <ul className="u-list" style={{ listStyle: "none", margin: "12px 0 0", padding: 0 }}>{slots.map((s) => (
              <li key={s.id} className="u-li u-portal-booking-item">
                <span><bdi>{formatLocalDateTime(s.starts_at, locale, userTz)}</bdi> → <bdi>{formatLocalDateTime(s.ends_at, locale, userTz)}</bdi> · <bdi>{s.status}</bdi></span>
                <Button variant="danger" disabled={busy || s.status !== "open"} onClick={() => void onDelSlot(s.id)}>{c.delSlot}</Button>
              </li>
            ))}</ul>
          )}
        </Card>
      </>
    )}
  </div>;
}
