"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LessonAgenda } from "@/components/journey/lesson-agenda";
import { SubscriptionSummary } from "@/components/journey/subscription-summary";
import { Alert, Button, Card } from "@/components/ui/primitives";
import { createMvpClient, normalizeUtcIso, type AppNotification, type Booking, type PricingPlan, type Subscription } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { classifyPortalError, mapBookingStatus, mapSubscriptionState, portalErrorMessage, toPanelKind } from "./portal-mappers";

const copy = {
  ar: { title: "لوحة المتعلم", sub: "حصصك واشتراكك الحالي.", book: "احجز حصة جديدة", plan: "الاشتراك والتسعير", open: "تفاصيل الحصة", retry: "تحديث", links: "روابط الحصص", login: "يلزم تسجيل الدخول.", notifs: "الإشعارات", noNotifs: "لا توجد إشعارات حالياً.", markRead: "تحديد كمقروء" },
  en: { title: "Learner dashboard", sub: "Your lessons and subscription.", book: "Book a lesson", plan: "Subscription & pricing", open: "Lesson details", retry: "Reload", links: "Lesson shortcuts", login: "Sign in to load data.", notifs: "Notifications", noNotifs: "No notifications right now.", markRead: "Mark read" },
} as const;
type Load = { status: "loading" } | { status: "error"; kind: ReturnType<typeof classifyPortalError>; message: string } | { status: "ready"; bookings: Booking[]; subs: Subscription[]; plans: PricingPlan[] };
export function LearnerDashboard({ locale, timezone = "UTC" }: { locale: Locale; timezone?: string }) {
  const c = copy[locale];
  const [state, setState] = useState<Load>({ status: "loading" }), [tick, setTick] = useState(0);
  const [notifs, setNotifs] = useState<AppNotification[]>([]);
  const reload = useCallback(() => { setState({ status: "loading" }); setTick((k) => k + 1); }, []);
  useEffect(() => {
    let active = true; const cl = createMvpClient({ locale });
    void Promise.all([cl.listBookings(), cl.listSubscriptions()]).then(async ([b, s]) => {
      const [plans, nf] = await Promise.all([
        cl.listPricing().then((r) => r.data).catch(() => [] as PricingPlan[]),
        cl.listNotifications().then((r) => r.data).catch(() => [] as AppNotification[]),
      ]);
      if (active) { setNotifs(nf); setState({ status: "ready", bookings: b.data, subs: s.data, plans }); }
    }).catch((e) => { if (active) setState({ status: "error", kind: classifyPortalError(e), message: portalErrorMessage(locale, e) }); });
    return () => { active = false; };
  }, [locale, tick]);

  async function onRead(id: string) {
    try {
      const updated = await createMvpClient({ locale }).markNotificationRead(id);
      setNotifs((cur) => cur.map((n) => n.id === id ? updated : n));
    } catch { /* keep current list on transient error */ }
  }

  const agenda = state.status !== "ready"
    ? { kind: state.status === "loading" ? "loading" as const : toPanelKind(state.kind) }
    : { kind: "ready" as const, timezone, entries: state.bookings.flatMap((b) => { const s = normalizeUtcIso(b.starts_at), e = normalizeUtcIso(b.ends_at); return s && e ? [{ id: b.id, title: locale === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`, startsAtUtc: s, endsAtUtc: e, status: mapBookingStatus(b.status) }] : []; }) };
  const sub = state.status !== "ready" ? { kind: state.status === "loading" ? "loading" as const : toPanelKind(state.kind) } : mapSubscriptionState(locale, state.subs[0] ?? null, state.plans);

  return <div className="u-portal-stack">
    <header className="u-portal-header">
      <h1 className="u-h1">{c.title}</h1><p className="u-bs u-muted">{c.sub}</p>
      <div className="u-portal-actions">
        <Link className="u-btn p" href="/learner/bookings">{c.book}</Link>
        <Link className="u-btn s" href="/learner/subscription">{c.plan}</Link>
        <Button variant="secondary" onClick={reload}>{c.retry}</Button>
      </div>
    </header>
    {state.status === "error" && <Alert tone={toPanelKind(state.kind) === "denied" ? "lock" : "err"} title={state.message} icon="!">{state.kind === "unauthenticated" && <p className="u-bs">{c.login}</p>}</Alert>}
    <div className="u-split">
      <div className="u-portal-stack">
        <LessonAgenda locale={locale} state={agenda} />
        {state.status === "ready" && state.bookings.length > 0 && <Card className="u-portal-card-wrap"><h2 className="u-h2">{c.links}</h2>
          <ul className="u-list" style={{ listStyle: "none", margin: 0, padding: 0 }}>{state.bookings.map((b) => <li key={b.id} className="u-li u-portal-booking-item">
            <span>{locale === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`} · <bdi>{b.status}</bdi></span>
            <Link className="u-btn s u-portal-link-row" href={`/learner/lessons/${encodeURIComponent(b.id)}`}>{c.open}</Link>
          </li>)}</ul>
        </Card>}
      </div>
      <div className="u-portal-stack">
        <SubscriptionSummary locale={locale} state={sub} />
        {state.status === "ready" && <Card className="u-portal-card-wrap"><h2 className="u-h2">{c.notifs}</h2>
          {!notifs.length ? <p className="u-bs u-muted">{c.noNotifs}</p> : (
            <ul className="u-list" style={{ listStyle: "none", margin: 0, padding: 0 }}>{notifs.map((n) => (
              <li key={n.id} className="u-li u-portal-booking-item">
                <div><strong>{locale === "ar" ? n.title_ar : n.title_en}</strong><p className="u-cap u-muted">{locale === "ar" ? n.body_ar : n.body_en}</p></div>
                {!n.read_at && <Button variant="secondary" onClick={() => void onRead(n.id)}>{c.markRead}</Button>}
              </li>
            ))}</ul>
          )}
        </Card>}
      </div>
    </div>
  </div>;
}
