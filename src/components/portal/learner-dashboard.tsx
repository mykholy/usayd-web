"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LessonAgenda } from "@/components/journey/lesson-agenda";
import { SubscriptionSummary } from "@/components/journey/subscription-summary";
import { Alert, Button, Card } from "@/components/ui/primitives";
import { createMvpClient, normalizeUtcIso, type AppNotification, type Booking, type LearnerProgress, type PricingPlan, type Subscription } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { formatLocalDateTime, resolveUserTimezone } from "@/lib/preferences/timezone";
import { classifyPortalError, mapBookingStatus, mapSubscriptionState, portalErrorMessage, toPanelKind } from "./portal-mappers";

const copy = {
  ar: {
    title: "لوحة المتعلم",
    sub: "حصصك واشتراكك الحالي وسجل التقدم.",
    book: "احجز حصة جديدة",
    plan: "الاشتراك والتسعير",
    open: "تفاصيل الحصة",
    retry: "تحديث",
    links: "روابط الحصص",
    login: "يلزم تسجيل الدخول.",
    notifs: "الإشعارات",
    noNotifs: "لا توجد إشعارات حالياً.",
    markRead: "تحديد كمقروء",
    markAllRead: "تحديد الكل كمقروء",
    notifErr: "تعذر تحميل الإشعارات.",
    notifActErr: "تعذر تحديث حالة الإشعار.",
    planErr: "تعذر تحميل تفاصيل الأسعار.",
    progress: "سجل التقدم والتقييمات",
    lessonsCount: "الحصص المسجلة",
    attendanceRate: "معدل الحضور",
    reportsCount: "التقارير المنشورة",
    avgEval: "متوسط التقييمات",
    progErr: "تعذر تحميل سجل التقدم.",
    memorization: "الحفظ",
    tajweed: "التجويد",
  },
  en: {
    title: "Learner dashboard",
    sub: "Your lessons, subscription, and progress.",
    book: "Book a lesson",
    plan: "Subscription & pricing",
    open: "Lesson details",
    retry: "Reload",
    links: "Lesson shortcuts",
    login: "Sign in to load data.",
    notifs: "Notifications",
    noNotifs: "No notifications right now.",
    markRead: "Mark read",
    markAllRead: "Mark all read",
    notifErr: "Could not load notifications.",
    notifActErr: "Could not update notification status.",
    planErr: "Could not load pricing details.",
    progress: "Progress & evaluations",
    lessonsCount: "Lessons recorded",
    attendanceRate: "Attendance rate",
    reportsCount: "Published reports",
    avgEval: "Evaluation averages",
    progErr: "Could not load progress history.",
    memorization: "Memorization",
    tajweed: "Tajweed",
  },
} as const;

type Load = { status: "loading" } | { status: "error"; kind: ReturnType<typeof classifyPortalError>; message: string } | { status: "ready"; bookings: Booking[]; subs: Subscription[]; plans: PricingPlan[] };

export function LearnerDashboard({ locale, timezone }: { locale: Locale; timezone?: string }) {
  const c = copy[locale];
  const [state, setState] = useState<Load>({ status: "loading" }), [tick, setTick] = useState(0);
  const [notifs, setNotifs] = useState<AppNotification[]>([]), [notifErr, setNotifErr] = useState<string | null>(null);
  const [planErr, setPlanErr] = useState<string | null>(null), [actionErr, setActionErr] = useState<string | null>(null);
  const [progress, setProgress] = useState<LearnerProgress | null>(null), [progErr, setProgErr] = useState<string | null>(null);
  const [userTz, setUserTz] = useState<string>(() => resolveUserTimezone(timezone));
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    setState({ status: "loading" });
    setNotifErr(null);
    setPlanErr(null);
    setActionErr(null);
    setProgress(null);
    setProgErr(null);
    setTick((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const cl = createMvpClient({ locale });
    void Promise.all([cl.listBookings(), cl.listSubscriptions()]).then(async ([b, s]) => {
      const [plansRes, nfRes, prefRes] = await Promise.allSettled([
        cl.listPricing(),
        cl.listNotifications(),
        cl.getPreferences(),
      ]);
      if (!active) return;
      const plans = plansRes.status === "fulfilled" ? plansRes.value.data : [];
      setPlanErr(plansRes.status === "rejected" ? `${c.planErr} (${portalErrorMessage(locale, plansRes.reason)})` : null);
      if (nfRes.status === "fulfilled") { setNotifs(nfRes.value.data); setNotifErr(null); }
      else { setNotifs([]); setNotifErr(`${c.notifErr} (${portalErrorMessage(locale, nfRes.reason)})`); }
      if (prefRes.status === "fulfilled") setUserTz(resolveUserTimezone(prefRes.value.timezone_id));
      else setUserTz(resolveUserTimezone(timezone));
      setState({ status: "ready", bookings: b.data, subs: s.data, plans });
    }).catch((e) => {
      if (active) setState({ status: "error", kind: classifyPortalError(e), message: portalErrorMessage(locale, e) });
    });
    return () => { active = false; };
  }, [locale, timezone, tick, c.planErr, c.notifErr]);

  useEffect(() => {
    let active = true;
    const cl = createMvpClient({ locale });
    void cl.getMyProgress().then((p) => {
      if (!active) return;
      setProgress(p);
      setProgErr(null);
    }).catch((e) => {
      if (!active) return;
      setProgress(null);
      setProgErr(`${c.progErr} (${portalErrorMessage(locale, e)})`);
    });
    return () => { active = false; };
  }, [locale, tick, c.progErr]);

  async function onRead(id: string) {
    setBusy(true);
    setActionErr(null);
    try {
      const updated = await createMvpClient({ locale }).markNotificationRead(id);
      setNotifs((cur) => cur.map((n) => n.id === id ? updated : n));
    } catch (e) {
      setActionErr(`${c.notifActErr} (${portalErrorMessage(locale, e)})`);
    } finally {
      setBusy(false);
    }
  }

  async function onMarkAllRead() {
    setBusy(true);
    setActionErr(null);
    try {
      await createMvpClient({ locale }).markAllNotificationsRead();
      const nowIso = new Date().toISOString();
      setNotifs((cur) => cur.map((n) => n.read_at ? n : { ...n, read_at: nowIso }));
    } catch (e) {
      setActionErr(`${c.notifActErr} (${portalErrorMessage(locale, e)})`);
    } finally {
      setBusy(false);
    }
  }

  const unreadCount = notifs.filter((n) => !n.read_at).length;
  const agenda = state.status !== "ready"
    ? { kind: state.status === "loading" ? "loading" as const : toPanelKind(state.kind) }
    : { kind: "ready" as const, timezone: userTz, entries: state.bookings.flatMap((b) => { const s = normalizeUtcIso(b.starts_at), e = normalizeUtcIso(b.ends_at); return s && e ? [{ id: b.id, title: locale === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`, startsAtUtc: s, endsAtUtc: e, status: mapBookingStatus(b.status) }] : []; }) };
  const sub = state.status !== "ready" ? { kind: state.status === "loading" ? "loading" as const : toPanelKind(state.kind) } : mapSubscriptionState(locale, state.subs[0] ?? null, state.plans);

  return (
    <div className="u-portal-stack">
      <header className="u-portal-header">
        <h1 className="u-h1">{c.title}</h1>
        <p className="u-bs u-muted">{c.sub}</p>
        <div className="u-portal-actions">
          <Link className="u-btn p" href="/learner/bookings">{c.book}</Link>
          <Link className="u-btn s" href="/learner/subscription">{c.plan}</Link>
          <Button variant="secondary" onClick={reload}>{c.retry}</Button>
        </div>
      </header>
      {state.status === "error" && (
        <Alert tone={toPanelKind(state.kind) === "denied" ? "lock" : "err"} title={state.message} icon="!">
          {state.kind === "unauthenticated" && <p className="u-bs">{c.login}</p>}
        </Alert>
      )}
      {planErr && state.status === "ready" && <Alert tone="warn" title={planErr} icon="!" />}
      {progErr && state.status === "ready" && <Alert tone="warn" title={progErr} icon="!" />}
      <div className="u-split">
        <div className="u-portal-stack">
          <LessonAgenda locale={locale} state={agenda} />
          {state.status === "ready" && progress && !progErr && (
            <Card className="u-portal-card-wrap">
              <h2 className="u-h2">{c.progress}</h2>
              <div className="u-portal-stack" style={{ gap: 8, marginTop: 8 }}>
                <p className="u-bs"><strong>{c.lessonsCount}:</strong> {progress.totals.lessons_recorded}</p>
                <p className="u-bs"><strong>{c.attendanceRate}:</strong> {progress.totals.attendance_rate !== null ? `${progress.totals.attendance_rate}%` : "—"}</p>
                <p className="u-bs"><strong>{c.reportsCount}:</strong> {progress.totals.published_reports_count}</p>
                {(progress.evaluation_averages.memorization !== null || progress.evaluation_averages.tajweed !== null || progress.evaluation_averages.fluency !== null || progress.evaluation_averages.participation !== null) && (
                  <p className="u-cap u-muted">
                    {c.avgEval} — {c.memorization}: {progress.evaluation_averages.memorization ?? "—"}, {c.tajweed}: {progress.evaluation_averages.tajweed ?? "—"}
                  </p>
                )}
              </div>
            </Card>
          )}
          {state.status === "ready" && state.bookings.length > 0 && (
            <Card className="u-portal-card-wrap">
              <h2 className="u-h2">{c.links}</h2>
              <ul className="u-list" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {state.bookings.map((b) => (
                  <li key={b.id} className="u-li u-portal-booking-item">
                    <div>
                      <strong>{locale === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`}</strong>
                      <p className="u-cap u-muted"><bdi>{formatLocalDateTime(b.starts_at, locale, userTz)}</bdi> · <bdi>{b.status}</bdi></p>
                    </div>
                    <Link className="u-btn s u-portal-link-row" href={`/learner/lessons/${encodeURIComponent(b.id)}`}>{c.open}</Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <div className="u-portal-stack">
          <SubscriptionSummary locale={locale} state={sub} />
          {state.status === "ready" && (
            <Card className="u-portal-card-wrap">
              <div className="u-between">
                <h2 className="u-h2">{c.notifs}</h2>
                {unreadCount > 0 && !notifErr && (
                  <Button variant="secondary" disabled={busy} onClick={() => void onMarkAllRead()}>{c.markAllRead}</Button>
                )}
              </div>
              {actionErr && <Alert tone="err" title={actionErr} icon="!" />}
              {notifErr ? (
                <Alert tone="err" title={notifErr} icon="!" />
              ) : !notifs.length ? (
                <p className="u-bs u-muted">{c.noNotifs}</p>
              ) : (
                <ul className="u-list" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {notifs.map((n) => (
                    <li key={n.id} className="u-li u-portal-booking-item">
                      <div>
                        <strong>{locale === "ar" ? n.title_ar : n.title_en}</strong>
                        <p className="u-cap u-muted">{locale === "ar" ? n.body_ar : n.body_en}</p>
                      </div>
                      {!n.read_at && (
                        <Button variant="secondary" disabled={busy} onClick={() => void onRead(n.id)}>{c.markRead}</Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
