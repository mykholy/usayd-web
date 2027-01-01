"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LessonReportFields } from "@/components/journey/lesson-report-fields";
import { Alert, Button, Card, LoadingSkeleton, TextAreaField } from "@/components/ui/primitives";
import { createIdempotencyKey, createMvpClient, MvpApiError, type LessonReport } from "@/lib/api/mvp-client";
import { getLessonDetail, type LessonDetail } from "@/lib/api/teacher-extras-client";
import type { Locale } from "@/lib/preferences/display";
import { classifyPortalError, portalErrorMessage, toPanelKind } from "./portal-mappers";

const copy = {
  ar: {
    back: "العودة لجدول المعلم", title: "محرر تقرير الحصة", sub: "احفظ مسودة أو انشر التقرير بعد مراجعته.",
    statusDraft: "مسودة جاهزة للحفظ أو النشر.", statusPublished: "هذا التقرير منشور للمتعلم.",
    save: "حفظ المسودة", publish: "نشر التقرير", confirmTitle: "تأكيد نشر التقرير",
    confirmBody: "سيصبح التقرير مرئيًا للمتعلم فور النشر. هل تريد المتابعة؟", confirmYes: "تأكيد النشر الآن", cancel: "إلغاء",
    strengths: "نقاط القوة", nextSteps: "الخطوات القادمة", reload: "إعادة التحميل",
    savedOk: "تم حفظ المسودة بنجاح.", publishedOk: "تم نشر التقرير بنجاح.",
    present: "حاضر", absent: "غائب", late: "متأخر", excused: "بعذر",
    requiredErr: "أكمل حالة الحضور وملاحظة المتعلم والواجب قبل الإرسال.", loading: "جارٍ تحميل التقرير...",
    conflict: "تم تعديل التقرير من جلسة أخرى. أعد التحميل قبل الحفظ.",
    briefing: "ملخص وتفاصيل الحصة", learner: "المتعلم", window: "نافذة الحصة", status: "الحالة",
  },
  en: {
    back: "Back to teacher schedule", title: "Lesson report editor", sub: "Save a draft or publish after review.",
    statusDraft: "Draft mode — ready to save or publish.", statusPublished: "Published — visible to the learner.",
    save: "Save draft", publish: "Publish report", confirmTitle: "Confirm report publication",
    confirmBody: "Publishing makes this report visible to the learner immediately. Continue?", confirmYes: "Confirm publish", cancel: "Cancel",
    strengths: "Strengths", nextSteps: "Next steps", reload: "Reload",
    savedOk: "Draft saved successfully.", publishedOk: "Report published successfully.",
    present: "Present", absent: "Absent", late: "Late", excused: "Excused",
    requiredErr: "Complete attendance, learner note, and homework before submitting.", loading: "Loading report...",
    conflict: "This report was updated elsewhere. Reload before saving.",
    briefing: "Lesson briefing & details", learner: "Learner", window: "Window", status: "Status",
  },
} as const;

export function TeacherLessonReport({ lessonId, locale }: { lessonId: string; locale: Locale }) {
  const c = copy[locale];
  const formRef = useRef<HTMLFormElement>(null);
  const keyRef = useRef<{ sig: string; key: string } | null>(null);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [tick, setTick] = useState(0);
  const [report, setReport] = useState<LessonReport | null>(null), [confirming, setConfirming] = useState(false);
  const [lessonDetail, setLessonDetail] = useState<LessonDetail | null>(null);
  const [loadErr, setLoadErr] = useState<{ kind: ReturnType<typeof classifyPortalError>; message: string } | null>(null);
  const [fb, setFb] = useState<{ tone: "ok" | "warn" | "err" | "lock"; message: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({});
  const reload = useCallback(() => { setLoading(true); setLoadErr(null); setConfirming(false); setReport(null); setLessonDetail(null); setTick((k) => k + 1); }, []);

  useEffect(() => {
    let active = true;
    void Promise.allSettled([
      createMvpClient({ locale }).getLessonReport(lessonId),
      getLessonDetail(lessonId, locale),
    ]).then(([reportResult, detailResult]) => {
      if (!active) return;

      let hasFatalError = false;
      if (reportResult.status === "fulfilled") {
        setReport(reportResult.value);
      } else {
        const err = reportResult.reason;
        if (classifyPortalError(err) === "notFound") {
          setReport(null);
        } else {
          hasFatalError = true;
          setLoadErr({ kind: classifyPortalError(err), message: portalErrorMessage(locale, err) });
        }
      }

      if (detailResult.status === "fulfilled") {
        setLessonDetail(detailResult.value);
      } else if (!hasFatalError) {
        setLessonDetail(null);
      }

      setLoading(false);
    });

    return () => { active = false; };
  }, [lessonId, locale, tick]);

  const attendanceOptions = [
    { value: "present", label: c.present }, { value: "late", label: c.late },
    { value: "absent", label: c.absent }, { value: "excused", label: c.excused },
  ];

  async function submit(status: "draft" | "published") {
    const form = formRef.current;
    if (!form) return;
    const fd = new FormData(form);
    const attendance_status = String(fd.get("attendance") ?? "").trim();
    const summary = String(fd.get("note") ?? "").trim();
    const homework = String(fd.get("homework") ?? "").trim();
    const strengths = String(fd.get("strengths") ?? "").trim();
    const next_steps = String(fd.get("next_steps") ?? "").trim();
    if (!attendance_status || !summary || !homework) { setFb({ tone: "warn", message: c.requiredErr }); setConfirming(false); return; }
    const sig = JSON.stringify({ status, attendance_status, summary, homework, strengths, next_steps });
    if (!keyRef.current || keyRef.current.sig !== sig) keyRef.current = { sig, key: createIdempotencyKey() };
    setBusy(true); setFb(null); setFieldErrors({});
    try {
      const saved = await createMvpClient({ locale }).saveLessonReport(
        lessonId,
        { status, summary, strengths, next_steps, homework, attendance_status, expected_revision: report?.revision ?? 0 },
        keyRef.current.key,
      );
      keyRef.current = null; setReport(saved); setConfirming(false);
      setFb({ tone: "ok", message: status === "published" ? c.publishedOk : c.savedOk });
    } catch (e) {
      const k = classifyPortalError(e);
      if (e instanceof MvpApiError && e.problem?.fieldErrors) setFieldErrors({ ...e.problem.fieldErrors });
      if (k === "conflict") keyRef.current = null;
      setFb({ tone: toPanelKind(k) === "denied" ? "lock" : k === "conflict" ? "warn" : "err", message: k === "conflict" ? c.conflict : portalErrorMessage(locale, e) });
      setConfirming(false);
    } finally { setBusy(false); }
  }

  return <div className="u-portal-stack">
    <header className="u-portal-header">
      <Link className="u-btn g u-portal-link-row" href="/teacher" style={{ alignSelf: "flex-start" }}>{c.back}</Link>
      <h1 className="u-h1">{c.title}</h1>
      <p className="u-bs u-muted">{c.sub}</p>
    </header>
    {loading && <LoadingSkeleton label={c.loading} />}
    {!loading && loadErr && <Alert tone={toPanelKind(loadErr.kind) === "denied" ? "lock" : "err"} title={loadErr.message} icon="!" />}
    {fb && <Alert tone={fb.tone} title={fb.message} icon={fb.tone === "ok" ? "✓" : "!"} />}
    {!loading && !loadErr && (
      <>
        {lessonDetail && (
          <Card className="u-portal-card-wrap">
            <h2 className="u-h2">{c.briefing}</h2>
            <p className="u-bs u-muted">
              {c.learner}: #{lessonDetail.learner_id} · {c.window}: <bdi>{lessonDetail.window_status}</bdi> · {c.status}: <bdi>{lessonDetail.status}</bdi>
            </p>
          </Card>
        )}
        <form ref={formRef} className="u-portal-stack" key={report?.id ?? "new"} onSubmit={(e) => { e.preventDefault(); void submit("draft"); }}>
          <LessonReportFields
            locale={locale}
            editable={!busy}
            attendanceOptions={attendanceOptions}
            ratingOptions={[]}
            passages={[]}
            defaultAttendance={report?.attendance_status ?? lessonDetail?.attendance?.status ?? ""}
            defaultNote={report?.summary ?? ""}
            defaultHomework={report?.homework ?? ""}
            statusMessage={report?.status === "published" ? c.statusPublished : c.statusDraft}
            actions={
              <div className="u-portal-stack">
                <div className="u-portal-actions">
                  <Button type="submit" variant="secondary" busy={busy}>{c.save}</Button>
                  <Button type="button" variant="primary" disabled={busy} onClick={() => setConfirming(true)}>{c.publish}</Button>
                  <Button type="button" variant="ghost" disabled={busy} onClick={reload}>{c.reload}</Button>
                </div>
                {confirming && (
                  <Alert tone="warn" title={c.confirmTitle} icon="!">
                    <p className="u-bs">{c.confirmBody}</p>
                    <div className="u-portal-actions" style={{ marginTop: 8 }}>
                      <Button type="button" variant="danger" busy={busy} onClick={() => void submit("published")}>{c.confirmYes}</Button>
                      <Button type="button" variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>{c.cancel}</Button>
                    </div>
                  </Alert>
                )}
              </div>
            }
          />
          <Card className="u-portal-card-wrap">
            <div className="u-portal-stack">
              <TextAreaField label={c.strengths} name="strengths" rows={2} defaultValue={report?.strengths ?? ""} disabled={busy} error={fieldErrors.strengths} />
              <TextAreaField label={c.nextSteps} name="next_steps" rows={2} defaultValue={report?.next_steps ?? ""} disabled={busy} error={fieldErrors.next_steps} />
            </div>
          </Card>
        </form>
      </>
    )}
  </div>;
}
