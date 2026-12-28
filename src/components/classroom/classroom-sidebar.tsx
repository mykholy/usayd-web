"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Button, Card, SelectField, StatusChip, TextAreaField } from "@/components/ui/primitives";
import {
  createIdempotencyKey,
  createMvpClient,
  type ClassroomParticipant,
  type EvaluationPassage,
  type LearnerProgress,
  type LessonAttendance,
  type LessonEvaluation,
  type LessonReport,
} from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { classifyPortalError, portalErrorMessage } from "@/components/portal/portal-mappers";
import { getClassroomCopy } from "./classroom-copy";
import { formatCoverageDuration } from "./classroom-session";

type SidebarTab = "participants" | "attendance" | "report" | "progress";

const RATING_KEYS = ["needs_review", "developing", "good", "excellent"] as const;

export function ClassroomSidebar({
  lessonId,
  locale,
  role,
  learnerId,
  initialParticipants,
}: {
  lessonId: string;
  locale: Locale;
  role: "learner" | "teacher" | "admin" | "unknown";
  learnerId?: string;
  initialParticipants: readonly ClassroomParticipant[];
}) {
  const c = getClassroomCopy(locale);
  const canEdit = role === "teacher" || role === "admin";
  const [tab, setTab] = useState<SidebarTab>("participants");
  const [refreshedParticipants, setRefreshedParticipants] = useState<ClassroomParticipant[] | null>(null);
  const participants = refreshedParticipants ?? initialParticipants;
  const [refreshTick, setRefreshTick] = useState(0);
  const [attendance, setAttendance] = useState<LessonAttendance | null>(null);
  const [attStatus, setAttStatus] = useState<"present" | "late" | "absent" | "excused">("present");
  const [attNotes, setAttNotes] = useState("");
  const [report, setReport] = useState<LessonReport | null>(null);
  const [reportRevision, setReportRevision] = useState<number>(0);
  const [summary, setSummary] = useState("");
  const [strengths, setStrengths] = useState("");
  const [nextSteps, setNextSteps] = useState("");
  const [homework, setHomework] = useState("");
  const [reportAtt, setReportAtt] = useState<"present" | "late" | "absent" | "excused">("present");
  const [evaluation, setEvaluation] = useState<LessonEvaluation>({});
  const [passages, setPassages] = useState<EvaluationPassage[]>([]);
  const [newPassageLabel, setNewPassageLabel] = useState("");
  const [newPassageRating, setNewPassageRating] = useState<EvaluationPassage["rating"]>("good");
  const [progress, setProgress] = useState<LearnerProgress | null>(null);
  const [progressError, setProgressError] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [attError, setAttError] = useState<string | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "warn" | "err"; message: string } | null>(null);

  function hydrateReport(r: LessonReport) {
    setReport(r);
    setReportRevision(r.revision ?? 0);
    setSummary(r.summary);
    setStrengths(r.strengths ?? "");
    setNextSteps(r.next_steps ?? "");
    setHomework(r.homework ?? "");
    if (["present", "late", "absent", "excused"].includes(r.attendance_status)) {
      setReportAtt(r.attendance_status as "present" | "late" | "absent" | "excused");
    }
    setEvaluation(r.evaluation ?? {});
    setPassages(r.evaluation?.passages ?? []);
  }

  const refreshSidebar = useCallback(() => {
    setRefreshTick((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const cl = createMvpClient({ locale });
    void Promise.allSettled([
      cl.getLessonParticipants(lessonId),
      cl.getLessonAttendance(lessonId),
      cl.getLessonReport(lessonId),
      role === "learner"
        ? cl.getMyProgress()
        : learnerId
          ? cl.getLearnerProgress(learnerId)
          : Promise.resolve(null),
    ]).then(([pRes, aRes, rRes, progRes]) => {
      if (!active) return;

      if (pRes.status === "fulfilled") {
        setRefreshedParticipants(pRes.value.participants);
      }
      if (aRes.status === "fulfilled") {
        setAttendance(aRes.value);
        setAttStatus(aRes.value.status);
        setAttNotes(aRes.value.notes ?? "");
        setAttError(null);
      } else if (classifyPortalError(aRes.reason) === "notFound") {
        setAttendance(null);
        setAttError(null);
      } else {
        setAttError(portalErrorMessage(locale, aRes.reason));
      }

      if (rRes.status === "fulfilled") {
        hydrateReport(rRes.value);
        setReportError(null);
      } else if (classifyPortalError(rRes.reason) === "notFound") {
        setReport(null);
        setReportRevision(0);
        setReportError(null);
      } else {
        setReportError(portalErrorMessage(locale, rRes.reason));
      }

      if (progRes.status === "fulfilled") {
        setProgress(progRes.value);
        setProgressError(null);
      } else if (classifyPortalError(progRes.reason) !== "notFound") {
        setProgressError(portalErrorMessage(locale, progRes.reason));
      }
    });
    return () => {
      active = false;
    };
  }, [lessonId, locale, role, learnerId, refreshTick]);

  async function saveAttendance() {
    setBusy(true);
    setFeedback(null);
    try {
      const saved = await createMvpClient({ locale }).recordLessonAttendance(
        lessonId,
        { status: attStatus, notes: attNotes.trim() || undefined },
        createIdempotencyKey(),
      );
      setAttendance(saved);
      setReportAtt(saved.status);
      setFeedback({ tone: "ok", message: c.attSaved });
      void refreshSidebar();
    } catch (e) {
      setFeedback({ tone: "err", message: portalErrorMessage(locale, e) });
    } finally {
      setBusy(false);
    }
  }

  async function submitReport(mode: "draft" | "published") {
    if (!summary.trim() || !reportAtt) {
      setFeedback({ tone: "warn", message: c.reportRequired });
      setConfirmPublish(false);
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const payload = {
        summary: summary.trim(),
        strengths: strengths.trim(),
        next_steps: nextSteps.trim(),
        homework: homework.trim(),
        attendance_status: reportAtt,
        expected_revision: reportRevision,
        evaluation: {
          ...evaluation,
          passages,
        },
      };
      const cl = createMvpClient({ locale });
      const saved =
        mode === "draft"
          ? await cl.saveLessonReportDraft(lessonId, payload, createIdempotencyKey())
          : await cl.saveLessonReport(lessonId, { ...payload, status: "published" }, createIdempotencyKey());
      hydrateReport(saved);
      setConfirmPublish(false);
      setFeedback({ tone: "ok", message: mode === "published" ? c.reportPublished : c.draftSaved });
      if (mode === "published") {
        void refreshSidebar();
      }
    } catch (e) {
      const kind = classifyPortalError(e);
      setFeedback({
        tone: kind === "conflict" ? "warn" : "err",
        message: kind === "conflict" ? c.reportConflict : portalErrorMessage(locale, e),
      });
      setConfirmPublish(false);
    } finally {
      setBusy(false);
    }
  }

  function addPassage() {
    const label = newPassageLabel.trim();
    if (!label) return;
    setPassages((cur) => [...cur, { label, rating: newPassageRating }]);
    setNewPassageLabel("");
  }

  const presenceLabel = (p: ClassroomParticipant["presence"]) =>
    p === "joined" ? c.presenceJoined : p === "left" ? c.presenceLeft : c.presenceExpected;

  const attendanceLabel = (status: string) =>
    status === "present"
      ? c.attPresent
      : status === "late"
        ? c.attLate
        : status === "excused"
          ? c.attExcused
          : status === "absent"
            ? c.attAbsent
            : status;

  return (
    <aside className="u-cls-sidebar" aria-label={c.pageTitle}>
      <div className="u-cls-tabs" role="tablist">
        {(["participants", "attendance", "report", "progress"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className="u-cls-tab"
            onClick={() => setTab(t)}
          >
            {c.tabs[t]}
          </button>
        ))}
      </div>

      {feedback && <Alert tone={feedback.tone} title={feedback.message} icon={feedback.tone === "ok" ? "✓" : "!"} />}

      {tab === "participants" && (
        <Card className="u-portal-card-wrap">
          <div className="u-between" style={{ marginBottom: 10 }}>
            <h2 className="u-h3">{c.participants}</h2>
            <Button variant="ghost" onClick={() => void refreshSidebar()}>
              {c.reload}
            </Button>
          </div>
          {participants.length === 0 ? (
            <p className="u-bs u-muted">{c.remoteWaiting}</p>
          ) : (
            <ul className="u-cls-report-list">
              {participants.map((p) => (
                <li key={p.participant_id} className="u-cls-report-item">
                  <div className="u-between">
                    <strong>{p.display_label}</strong>
                    <StatusChip tone={p.presence === "joined" ? "ok" : p.presence === "left" ? "warn" : "info"} icon="●">
                      {presenceLabel(p.presence)}
                    </StatusChip>
                  </div>
                  <p className="u-cap u-muted" style={{ marginTop: 4 }}>
                    {c.coverage}: <bdi>{formatCoverageDuration(p.coverage_seconds)}</bdi>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "attendance" && (
        <Card className="u-portal-card-wrap">
          <h2 className="u-h3">{c.attTitle}</h2>
          {attError && <Alert tone="err" title={attError} icon="!" />}
          {attendance && (
            <div style={{ marginBlock: 10 }}>
              <StatusChip tone={attendance.status === "absent" ? "warn" : "ok"} icon="●">
                {attendanceLabel(attendance.status)}
              </StatusChip>
              {attendance.coverage_seconds !== undefined && (
                <p className="u-cap u-muted" style={{ marginTop: 6 }}>
                  {c.coverage}: <bdi>{formatCoverageDuration(attendance.coverage_seconds)}</bdi>
                </p>
              )}
              {attendance.notes && <p className="u-bs" style={{ marginTop: 6 }}>{attendance.notes}</p>}
            </div>
          )}
          {!attendance && !attError && !canEdit && <p className="u-bs u-muted">{c.attNone}</p>}
          {canEdit && (
            <div className="u-col" style={{ marginTop: 10 }}>
              <SelectField
                label={c.attStatus}
                value={attStatus}
                disabled={busy}
                onChange={(e) => setAttStatus(e.target.value as "present" | "late" | "absent" | "excused")}
              >
                <option value="present">{c.attPresent}</option>
                <option value="late">{c.attLate}</option>
                <option value="absent">{c.attAbsent}</option>
                <option value="excused">{c.attExcused}</option>
              </SelectField>
              <TextAreaField
                label={c.attNotes}
                rows={2}
                value={attNotes}
                disabled={busy}
                onChange={(e) => setAttNotes(e.target.value)}
              />
              <Button variant="primary" busy={busy} onClick={() => void saveAttendance()}>
                {c.attSave}
              </Button>
            </div>
          )}
        </Card>
      )}

      {tab === "report" && (
        <Card className="u-portal-card-wrap">
          <div className="u-between" style={{ marginBottom: 10 }}>
            <h2 className="u-h3">{c.reportTitle}</h2>
            {report && (
              <StatusChip tone={report.status === "published" ? "ok" : "warn"} icon="●">
                {report.status === "published" ? c.reportPublishedChip : c.reportDraftChip}
              </StatusChip>
            )}
          </div>
          {reportError && <Alert tone="err" title={reportError} icon="!" />}

          {!canEdit && !report && !reportError && <p className="u-bs u-muted">{c.reportAwaiting}</p>}
          {!canEdit && report && (
            <div className="u-col">
              <p dir="auto" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{report.summary}</p>
              {report.evaluation && (
                <div className="u-cls-metrics">
                  {(["memorization", "tajweed", "fluency", "participation"] as const).map((k) => {
                    const val = report.evaluation?.[k];
                    if (val == null) return null;
                    const lbl = k === "memorization" ? c.evalMemo : k === "tajweed" ? c.evalTajweed : k === "fluency" ? c.evalFluency : c.evalParticipation;
                    return (
                      <div key={k} className="u-cls-metric">
                        <span className="u-cap">{lbl}</span>
                        <div className="u-h3"><bdi>{val}/5</bdi></div>
                      </div>
                    );
                  })}
                </div>
              )}
              {report.strengths && <p className="u-bs"><strong>{c.strengthsLabel}:</strong> {report.strengths}</p>}
              {report.next_steps && <p className="u-bs"><strong>{c.nextStepsLabel}:</strong> {report.next_steps}</p>}
              {report.homework && <p className="u-bs"><strong>{c.homeworkLabel}:</strong> {report.homework}</p>}
            </div>
          )}

          {canEdit && (
            <div className="u-col">
              <p className="u-h3" style={{ fontSize: 16 }}>{c.evalTitle}</p>
              <div className="u-cls-rubric-grid">
                {(["memorization", "tajweed", "fluency", "participation"] as const).map((k) => {
                  const lbl = k === "memorization" ? c.evalMemo : k === "tajweed" ? c.evalTajweed : k === "fluency" ? c.evalFluency : c.evalParticipation;
                  return (
                    <SelectField
                      key={k}
                      label={lbl}
                      value={evaluation[k] ? String(evaluation[k]) : ""}
                      disabled={busy}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setEvaluation((cur) => ({ ...cur, [k]: raw ? Number(raw) : null }));
                      }}
                    >
                      <option value="">{c.ratingChoose}</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </SelectField>
                  );
                })}
              </div>

              <div className="u-cls-passage-row">
                <label className="u-field">
                  {c.passageLabel}
                  <input
                    className="u-input"
                    value={newPassageLabel}
                    disabled={busy}
                    onChange={(e) => setNewPassageLabel(e.target.value)}
                  />
                </label>
                <SelectField
                  label={c.passageRating}
                  value={newPassageRating ?? "good"}
                  disabled={busy}
                  onChange={(e) => setNewPassageRating(e.target.value as EvaluationPassage["rating"])}
                >
                  {RATING_KEYS.map((rk) => (
                    <option key={rk} value={rk}>{c.ratings[rk]}</option>
                  ))}
                </SelectField>
                <Button variant="secondary" disabled={busy || !newPassageLabel.trim()} onClick={addPassage}>
                  {c.passageAdd}
                </Button>
              </div>
              {passages.length > 0 && (
                <ul className="u-cls-report-list">
                  {passages.map((p, idx) => (
                    <li key={`${p.label}-${idx}`} className="u-cls-report-item u-between">
                      <span>{p.label} {p.rating ? `· ${c.ratings[p.rating]}` : ""}</span>
                      <Button variant="ghost" onClick={() => setPassages((cur) => cur.filter((_, i) => i !== idx))}>
                        {c.passageRemove}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}

              <SelectField
                label={c.attStatus}
                value={reportAtt}
                disabled={busy}
                onChange={(e) => setReportAtt(e.target.value as "present" | "late" | "absent" | "excused")}
              >
                <option value="present">{c.attPresent}</option>
                <option value="late">{c.attLate}</option>
                <option value="absent">{c.attAbsent}</option>
                <option value="excused">{c.attExcused}</option>
              </SelectField>
              <TextAreaField label={c.summaryLabel} rows={3} value={summary} disabled={busy} onChange={(e) => setSummary(e.target.value)} />
              <TextAreaField label={c.strengthsLabel} rows={2} value={strengths} disabled={busy} onChange={(e) => setStrengths(e.target.value)} />
              <TextAreaField label={c.nextStepsLabel} rows={2} value={nextSteps} disabled={busy} onChange={(e) => setNextSteps(e.target.value)} />
              <TextAreaField label={c.homeworkLabel} rows={2} value={homework} disabled={busy} onChange={(e) => setHomework(e.target.value)} />

              <div className="u-portal-actions">
                <Button variant="secondary" busy={busy} disabled={busy || (role === "teacher" && report?.status === "published")} onClick={() => void submitReport("draft")}>
                  {c.saveDraft}
                </Button>
                <Button variant="primary" disabled={busy || report?.status === "published"} onClick={() => setConfirmPublish(true)}>
                  {c.publishReport}
                </Button>
                <Button variant="ghost" disabled={busy} onClick={() => void refreshSidebar()}>
                  {c.reload}
                </Button>
              </div>
              {confirmPublish && (
                <Alert tone="warn" title={c.publishConfirmTitle} icon="!">
                  <p className="u-bs">{c.publishConfirmBody}</p>
                  <div className="u-portal-actions" style={{ marginTop: 8 }}>
                    <Button variant="danger" busy={busy} onClick={() => void submitReport("published")}>
                      {c.publishConfirmYes}
                    </Button>
                    <Button variant="secondary" disabled={busy} onClick={() => setConfirmPublish(false)}>
                      {c.cancel}
                    </Button>
                  </div>
                </Alert>
              )}
              <Link className="u-btn g u-portal-link-row" href={`/teacher/lessons/${encodeURIComponent(lessonId)}/report`}>
                {c.fullEditorLink}
              </Link>
            </div>
          )}
        </Card>
      )}

      {tab === "progress" && (
        <Card className="u-portal-card-wrap">
          <div className="u-between" style={{ marginBottom: 10 }}>
            <h2 className="u-h3">{c.progressTitle}</h2>
            <Button variant="ghost" onClick={() => void refreshSidebar()}>
              {c.reload}
            </Button>
          </div>
          {progressError && <Alert tone="err" title={progressError} icon="!" />}
          {!progress || (progress.totals.lessons_recorded === 0 && progress.totals.published_reports_count === 0) ? (
            <p className="u-bs u-muted">{c.progressEmpty}</p>
          ) : (
            <div className="u-col">
              <div className="u-cls-metrics">
                <div className="u-cls-metric">
                  <span className="u-cap">{c.progressLessons}</span>
                  <div className="u-h3"><bdi>{progress.totals.lessons_recorded}</bdi></div>
                </div>
                <div className="u-cls-metric">
                  <span className="u-cap">{c.progressRate}</span>
                  <div className="u-h3"><bdi>{progress.totals.attendance_rate !== null ? `${progress.totals.attendance_rate}%` : "—"}</bdi></div>
                </div>
                <div className="u-cls-metric">
                  <span className="u-cap">{c.progressReports}</span>
                  <div className="u-h3"><bdi>{progress.totals.published_reports_count}</bdi></div>
                </div>
              </div>
              <p className="u-cap" style={{ fontWeight: 600 }}>{c.progressAverages}</p>
              <div className="u-cls-metrics">
                {(["memorization", "tajweed", "fluency", "participation"] as const).map((k) => {
                  const val = progress.evaluation_averages[k];
                  const lbl = k === "memorization" ? c.evalMemo : k === "tajweed" ? c.evalTajweed : k === "fluency" ? c.evalFluency : c.evalParticipation;
                  return (
                    <div key={k} className="u-cls-metric">
                      <span className="u-cap">{lbl}</span>
                      <div className="u-h3"><bdi>{val !== null ? `${val}/5` : "—"}</bdi></div>
                    </div>
                  );
                })}
              </div>
              {progress.recent_reports.length > 0 && (
                <>
                  <p className="u-cap" style={{ fontWeight: 600 }}>{c.progressRecent}</p>
                  <ul className="u-cls-report-list">
                    {progress.recent_reports.map((r) => (
                      <li key={r.id} className="u-cls-report-item">
                        <div className="u-between">
                          <strong>{c.lessonLabel} #{r.booking_id}</strong>
                          <span className="u-cap">{attendanceLabel(r.attendance_status)}</span>
                        </div>
                        <p className="u-bs" style={{ marginTop: 4 }}>{r.summary}</p>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </Card>
      )}
    </aside>
  );
}
