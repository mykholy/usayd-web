"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LearnerReport, type LearnerReportState } from "@/components/journey/learner-report";
import { LessonDetailPanel, type LessonDetailState } from "@/components/journey/lesson-detail-panel";
import { Alert, Button, Card } from "@/components/ui/primitives";
import { createMvpClient, safeHttpsUrl, type LessonJoin } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { classifyPortalError, mapLearnerReportState, mapLessonDetailState, portalErrorMessage, toPanelKind } from "./portal-mappers";

const copy = {
  ar: { back: "العودة", h: "تفاصيل الحصة والتقرير", check: "التحقق من نافذة الدخول", open: "فتح رابط الحصة الآمن", ready: "النافذة مفتوحة.", blocked: "النافذة مغلقة.", unsafe: "رابط غير آمن.", reload: "تحديث" },
  en: { back: "Back", h: "Lesson details & report", check: "Check join window", open: "Open secure meeting link", ready: "Join window open.", blocked: "Join window closed.", unsafe: "HTTPS URL required.", reload: "Refresh" },
} as const;
export function LearnerLessonDetail({ lessonId, locale, timezone = "UTC" }: { lessonId: string; locale: Locale; timezone?: string }) {
  const c = copy[locale];
  const [detail, setDetail] = useState<LessonDetailState>({ kind: "loading" }), [report, setReport] = useState<LearnerReportState>({ kind: "loading" });
  const [join, setJoin] = useState<LessonJoin | null>(null), [joining, setJoining] = useState(false), [tick, setTick] = useState(0);
  const [fb, setFb] = useState<{ tone: "ok" | "warn" | "err" | "lock"; message: string } | null>(null);
  const reload = useCallback(() => { setDetail({ kind: "loading" }); setReport({ kind: "loading" }); setFb(null); setTick((k) => k + 1); }, []);
  useEffect(() => {
    let active = true; const cl = createMvpClient({ locale });
    void Promise.allSettled([cl.listBookings(), cl.getLessonReport(lessonId)]).then(([br, rr]) => {
      if (!active) return;
      if (br.status === "fulfilled") { const b = br.value.data.find((x) => x.id === lessonId); setDetail(b ? mapLessonDetailState(b, null, locale, timezone) : { kind: "empty" }); }
      else { const k = toPanelKind(classifyPortalError(br.reason)); setDetail({ kind: k }); setFb({ tone: k === "denied" ? "lock" : "err", message: portalErrorMessage(locale, br.reason) }); }
      if (rr.status === "fulfilled") setReport(mapLearnerReportState(rr.value, locale));
      else { const k = classifyPortalError(rr.reason); setReport({ kind: k === "notFound" ? "awaiting" : toPanelKind(k) }); }
    });
    return () => { active = false; };
  }, [lessonId, locale, timezone, tick]);

  async function onCheck() {
    setJoining(true); setFb(null);
    try {
      const r = await createMvpClient({ locale }).joinLesson(lessonId);
      setJoin(r);
      setFb(r.can_join ? { tone: safeHttpsUrl(r.meeting_url) ? "ok" : "warn", message: safeHttpsUrl(r.meeting_url) ? c.ready : c.unsafe } : { tone: "warn", message: `${c.blocked} (${r.window_status})` });
    } catch (e) { setFb({ tone: toPanelKind(classifyPortalError(e)) === "denied" ? "lock" : "err", message: portalErrorMessage(locale, e) }); }
    finally { setJoining(false); }
  }

  const url = join?.can_join ? safeHttpsUrl(join.meeting_url) : null;
  return <div className="u-portal-stack">
    <header className="u-portal-header"><Link className="u-btn g u-portal-link-row" href="/learner" style={{ alignSelf: "flex-start" }}>{c.back}</Link><h1 className="u-h1">{c.h}</h1></header>
    {fb && <Alert tone={fb.tone} title={fb.message} icon={fb.tone === "ok" ? "✓" : "!"} />}
    <div className="u-split">
      <div className="u-portal-stack">
        <LessonDetailPanel locale={locale} state={detail} />
        <Card className="u-portal-card-wrap"><div className="u-portal-actions">
          <Button variant="primary" busy={joining} disabled={detail.kind !== "ready"} onClick={() => void onCheck()}>{c.check}</Button>
          <Button variant="secondary" disabled={joining} onClick={reload}>{c.reload}</Button>
          {url && <a className="u-btn a u-portal-link-row" href={url} target="_blank" rel="noopener noreferrer">{c.open}</a>}
        </div></Card>
      </div>
      <LearnerReport locale={locale} state={report} />
    </div>
  </div>;
}
