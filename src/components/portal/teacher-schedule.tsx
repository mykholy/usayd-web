"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LessonAgenda } from "@/components/journey/lesson-agenda";
import { Alert, Button, Card } from "@/components/ui/primitives";
import { createMvpClient, normalizeUtcIso, type Booking } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { classifyPortalError, mapBookingStatus, portalErrorMessage, toPanelKind } from "./portal-mappers";

const copy = {
  ar: { title: "جدول المعلم", sub: "اعرض حصصك القادمة وانتقل لتحرير تقاريرها.", reload: "تحديث الجدول", list: "إدارة تقارير الحصص", empty: "لا توجد حصص مجدولة حاليًا.", edit: "تحرير التقرير", denied: "يتطلب هذا القسم حساب معلم." },
  en: { title: "Teacher schedule", sub: "Review assigned lessons and open report editors.", reload: "Reload schedule", list: "Lesson reports", empty: "No lessons are scheduled right now.", edit: "Edit report", denied: "A teacher session is required for this workspace." },
} as const;

type Load = { status: "loading" } | { status: "error"; kind: ReturnType<typeof classifyPortalError>; message: string } | { status: "ready"; bookings: Booking[] };

export function TeacherSchedule({ locale, timezone = "UTC" }: { locale: Locale; timezone?: string }) {
  const c = copy[locale];
  const [state, setState] = useState<Load>({ status: "loading" }), [tick, setTick] = useState(0);
  const reload = useCallback(() => { setState({ status: "loading" }); setTick((k) => k + 1); }, []);
  useEffect(() => {
    let active = true;
    void createMvpClient({ locale }).listBookings().then(
      (r) => { if (active) setState({ status: "ready", bookings: r.data }); },
      (e) => { if (active) setState({ status: "error", kind: classifyPortalError(e), message: portalErrorMessage(locale, e) }); },
    );
    return () => { active = false; };
  }, [locale, tick]);

  const agenda = state.status !== "ready"
    ? { kind: state.status === "loading" ? "loading" as const : toPanelKind(state.kind) }
    : { kind: "ready" as const, timezone, entries: state.bookings.flatMap((b) => { const s = normalizeUtcIso(b.starts_at), e = normalizeUtcIso(b.ends_at); return s && e ? [{ id: b.id, title: locale === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`, startsAtUtc: s, endsAtUtc: e, status: mapBookingStatus(b.status) }] : []; }) };

  return <div className="u-portal-stack">
    <header className="u-portal-header">
      <h1 className="u-h1">{c.title}</h1><p className="u-bs u-muted">{c.sub}</p>
      <div className="u-portal-actions"><Button variant="secondary" onClick={reload}>{c.reload}</Button></div>
    </header>
    {state.status === "error" && <Alert tone={toPanelKind(state.kind) === "denied" ? "lock" : "err"} title={state.message} icon="!">{toPanelKind(state.kind) === "denied" && <p className="u-bs">{c.denied}</p>}</Alert>}
    <LessonAgenda locale={locale} state={agenda} />
    {state.status === "ready" && (
      <Card className="u-portal-card-wrap">
        <h2 className="u-h2">{c.list}</h2>
        {!state.bookings.length ? <p className="u-bs u-muted">{c.empty}</p> : (
          <ul className="u-list" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {state.bookings.map((b) => (
              <li key={b.id} className="u-li u-portal-booking-item">
                <div><strong>{locale === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`}</strong><p className="u-cap"><bdi>{b.starts_at}</bdi> · <bdi>{b.status}</bdi></p></div>
                <Link className="u-btn p u-portal-link-row" href={`/teacher/lessons/${encodeURIComponent(b.id)}/report`}>{c.edit}</Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    )}
  </div>;
}
