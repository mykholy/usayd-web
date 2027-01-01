"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { BookingTimeSelection, type BookingTimeState } from "@/components/journey/booking-time-selection";
import { Alert, Button, Card } from "@/components/ui/primitives";
import { createIdempotencyKey, createMvpClient, normalizeUtcIso, type AvailableSlot, type Booking } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { formatLocalDateTime, resolveUserTimezone } from "@/lib/preferences/timezone";
import { classifyPortalError, portalErrorMessage, toPanelKind } from "./portal-mappers";

const copy = {
  ar: { sub: "اختر موعدًا متاحًا وأكّد الحجز.", confirm: "تأكيد حجز الموعد", refresh: "تحديث المواعيد", pick: "اختر موعدًا أولًا.", ok: "تم تأكيد الحجز بنجاح.", list: "حجوزاتي الحالية", empty: "لا توجد حجوزات مسجلة بعد.", open: "تفاصيل الحصة", loading: "جارٍ التحميل..." },
  en: { sub: "Choose an available slot and confirm.", confirm: "Confirm booking", refresh: "Refresh slots", pick: "Select a slot first.", ok: "Booking confirmed successfully.", list: "My current bookings", empty: "No bookings recorded yet.", open: "Lesson details", loading: "Loading bookings..." },
} as const;

export function LearnerBookings({
  locale,
  learnerZone,
  initialTeacherId,
  initialSlotId,
  initialSlotStart,
}: {
  locale: Locale;
  learnerZone?: string;
  initialTeacherId?: string;
  initialSlotId?: string;
  initialSlotStart?: string;
}) {
  const c = copy[locale];
  const [slotState, setSlotState] = useState<BookingTimeState>({ kind: "loading" }), [rawSlots, setRawSlots] = useState<AvailableSlot[]>([]);
  const [bookings, setBookings] = useState<Booking[] | null>(null), [bErr, setBErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [userTz, setUserTz] = useState<string>(() => resolveUserTimezone(learnerZone));
  const [fb, setFb] = useState<{ tone: "ok" | "err" | "warn"; message: string } | null>(null), [tick, setTick] = useState(0);
  const keyRef = useRef<{ slotId: string; key: string } | null>(null);
  const reload = useCallback(() => { setSlotState({ kind: "loading" }); setBErr(null); setTick((k) => k + 1); }, []);
  useEffect(() => {
    let active = true; const cl = createMvpClient({ locale });
    void Promise.allSettled([cl.listAvailableSlots(), cl.listBookings(), cl.getPreferences()]).then(([sr, br, pr]) => {
      if (!active) return;
      const tz = pr.status === "fulfilled" ? resolveUserTimezone(pr.value.timezone_id) : resolveUserTimezone(learnerZone);
      setUserTz(tz);
      if (sr.status === "fulfilled") {
        const slots = sr.value.data.flatMap((s) => { const a = normalizeUtcIso(s.starts_at), b = normalizeUtcIso(s.ends_at); return a && b ? [{ id: s.id, startsAtUtc: a, endsAtUtc: b }] : []; });
        const matched = initialSlotId
          ? sr.value.data.find((s) => {
              if (String(s.id) !== String(initialSlotId)) return false;
              if (initialTeacherId && String(s.teacher_id ?? "") !== String(initialTeacherId)) return false;
              if (initialSlotStart) {
                const want = normalizeUtcIso(initialSlotStart), got = normalizeUtcIso(s.starts_at);
                if (want && got && want !== got) return false;
              }
              return true;
            })
          : undefined;
        setRawSlots(sr.value.data);
        setSlotState(slots.length ? { kind: "ready", zones: { learnerZone: tz, teacherZone: "UTC" }, slots, ...(matched ? { initialSelection: String(matched.id) } : {}) } : { kind: "empty" });
      } else { const k = classifyPortalError(sr.reason); setRawSlots([]); setSlotState({ kind: k === "conflict" ? "conflict" : toPanelKind(k) }); setFb({ tone: "err", message: portalErrorMessage(locale, sr.reason) }); }
      if (br.status === "fulfilled") setBookings(br.value.data); else { setBookings([]); setBErr(portalErrorMessage(locale, br.reason)); }
    });
    return () => { active = false; };
  }, [locale, learnerZone, initialTeacherId, initialSlotId, initialSlotStart, tick]);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const slotId = String(new FormData(e.currentTarget).get("slotId") ?? "").trim();
    if (!slotId) { setFb({ tone: "warn", message: c.pick }); return; }
    if (!keyRef.current || keyRef.current.slotId !== slotId) keyRef.current = { slotId, key: createIdempotencyKey() };
    setBusy(true); setFb(null);
    try {
      await createMvpClient({ locale }).createBooking({ slot_id: slotId, program_id: rawSlots.find((s) => s.id === slotId)?.program_id }, keyRef.current.key);
      keyRef.current = null; setFb({ tone: "ok", message: c.ok }); reload();
    } catch (err) {
      const k = classifyPortalError(err); if (k === "conflict") { keyRef.current = null; setSlotState({ kind: "conflict" }); }
      setFb({ tone: k === "conflict" ? "warn" : "err", message: portalErrorMessage(locale, err) });
    } finally { setBusy(false); }
  }

  return <div className="u-portal-stack">
    <p className="u-bs u-muted">{c.sub}</p>
    {fb && <Alert tone={fb.tone} title={fb.message} icon={fb.tone === "ok" ? "✓" : "!"} />}
    <form onSubmit={(e) => void onSubmit(e)} className="u-portal-stack">
      <BookingTimeSelection locale={locale} state={slotState} fieldName="slotId" />
      <div className="u-portal-actions">
        {slotState.kind === "ready" && <Button type="submit" variant="primary" busy={busy}>{c.confirm}</Button>}
        <Button type="button" variant="secondary" disabled={busy} onClick={reload}>{c.refresh}</Button>
      </div>
    </form>
    <Card className="u-portal-card-wrap"><h2 className="u-h2">{c.list}</h2>
      {bookings === null && <p role="status" className="u-bs">{c.loading}</p>}
      {bErr && <Alert tone="err" title={bErr} icon="!" />}
      {bookings !== null && !bErr && !bookings.length && <p className="u-bs u-muted">{c.empty}</p>}
      {bookings && bookings.length > 0 && <ul className="u-list" style={{ listStyle: "none", margin: 0, padding: 0 }}>{bookings.map((b) => <li key={b.id} className="u-li u-portal-booking-item">
        <div><strong>{locale === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`}</strong><p className="u-cap u-muted"><bdi>{formatLocalDateTime(b.starts_at, locale, userTz)}</bdi> · <bdi>{b.status}</bdi></p></div>
        <Link className="u-btn s u-portal-link-row" href={`/learner/lessons/${encodeURIComponent(b.id)}`}>{c.open}</Link>
      </li>)}</ul>}
    </Card>
  </div>;
}
