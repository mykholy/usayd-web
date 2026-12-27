"use client";
import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, LoadingSkeleton, StatusChip, TextField } from "@/components/ui/primitives";
import { createMvpClient, type FeatureFlag, type QueueMetrics } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { classifyPortalError, portalErrorMessage, toPanelKind } from "./portal-mappers";
import { AdminOperationsTabs } from "./admin-operations-tabs";

const copy = {
  ar: {
    title: "وحدة عمليات الإدارة", sub: "إدارة أعلام الميزات ومراقبة مقاييس الصفوف.",
    reload: "تحديث البيانات", deniedTitle: "وصول مقيّد للإدارة", deniedBody: "يتطلب هذا القسم صلاحية مدير النظام.",
    flagsTitle: "أعلام الميزات (Feature Flags)", emptyFlags: "لا توجد أعلام ميزات مسجلة.",
    enabled: "مفعّل", disabled: "معطّل", reasonLabel: "سبب التعديل (إلزامي)", reasonPlaceholder: "اذكر المبرر الإداري للتعديل",
    reasonRequired: "أدخل سبب التعديل قبل الحفظ.", enableBtn: "طلب التفعيل", disableBtn: "طلب التعطيل",
    confirmTitle: "تأكيد تعديل علم الميزة", confirmYes: "تأكيد وتنفيذ التعديل", cancel: "إلغاء",
    updatedOk: "تم تحديث علم الميزة بنجاح.", metricsTitle: "مقاييس صفوف المعالجة", emptyMetrics: "لا توجد مقاييس متاحة.",
    loading: "جارٍ تحميل لوحة الإدارة...",
  },
  en: {
    title: "Admin operations console", sub: "Manage runtime feature flags and inspect queue metrics.",
    reload: "Reload console", deniedTitle: "Administrator access required", deniedBody: "This console is restricted to administrator sessions.",
    flagsTitle: "Feature flags", emptyFlags: "No feature flags returned.",
    enabled: "Enabled", disabled: "Disabled", reasonLabel: "Change reason (required)", reasonPlaceholder: "Describe why this flag is changing",
    reasonRequired: "Enter a reason before updating a flag.", enableBtn: "Request enable", disableBtn: "Request disable",
    confirmTitle: "Confirm feature flag change", confirmYes: "Confirm and apply", cancel: "Cancel",
    updatedOk: "Feature flag updated successfully.", metricsTitle: "Queue metrics", emptyMetrics: "No queue metrics returned.",
    loading: "Loading operations console...",
  },
} as const;

type PendingChange = { key: string; enabled: boolean; reason: string };

export function AdminConsole({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [loading, setLoading] = useState(true), [tick, setTick] = useState(0), [busyKey, setBusyKey] = useState<string | null>(null);
  const [flags, setFlags] = useState<FeatureFlag[]>([]), [metrics, setMetrics] = useState<QueueMetrics | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({}), [reasonErrs, setReasonErrs] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<PendingChange | null>(null);
  const [err, setErr] = useState<{ kind: ReturnType<typeof classifyPortalError>; message: string } | null>(null);
  const [fb, setFb] = useState<{ tone: "ok" | "warn" | "err" | "lock"; message: string } | null>(null);
  const reload = useCallback(() => { setLoading(true); setErr(null); setPending(null); setTick((k) => k + 1); }, []);

  useEffect(() => {
    let active = true;
    const cl = createMvpClient({ locale });
    void Promise.all([cl.listFeatureFlags(), cl.getQueueMetrics()]).then(
      ([f, m]) => { if (active) { setFlags(f.data); setMetrics(m); setLoading(false); } },
      (e) => { if (active) { setFlags([]); setMetrics(null); setErr({ kind: classifyPortalError(e), message: portalErrorMessage(locale, e) }); setLoading(false); } },
    );
    return () => { active = false; };
  }, [locale, tick]);

  function requestToggle(flag: FeatureFlag) {
    const reason = (reasons[flag.key] ?? "").trim();
    if (!reason) {
      setReasonErrs((p) => ({ ...p, [flag.key]: c.reasonRequired }));
      setPending(null);
      return;
    }
    setReasonErrs((p) => ({ ...p, [flag.key]: "" }));
    setPending({ key: flag.key, enabled: !flag.enabled, reason });
  }

  async function applyChange() {
    if (!pending) return;
    setBusyKey(pending.key); setFb(null);
    try {
      const updated = await createMvpClient({ locale }).updateFeatureFlag(pending.key, { enabled: pending.enabled, reason: pending.reason });
      setFlags((cur) => cur.map((f) => f.key === updated.key ? updated : f));
      setReasons((p) => ({ ...p, [updated.key]: "" }));
      setPending(null);
      setFb({ tone: "ok", message: c.updatedOk });
    } catch (e) {
      const k = classifyPortalError(e);
      setPending(null);
      setFb({ tone: toPanelKind(k) === "denied" ? "lock" : "err", message: portalErrorMessage(locale, e) });
    } finally { setBusyKey(null); }
  }

  const denied = err && toPanelKind(err.kind) === "denied";
  const metricEntries = metrics ? Object.entries(metrics) : [];

  return <div className="u-portal-stack">
    <header className="u-portal-header">
      <h1 className="u-h1">{c.title}</h1><p className="u-bs u-muted">{c.sub}</p>
      <div className="u-portal-actions"><Button variant="secondary" onClick={reload}>{c.reload}</Button></div>
    </header>
    {loading && <LoadingSkeleton label={c.loading} />}
    {!loading && err && (
      <Alert tone={denied ? "lock" : "err"} title={denied ? c.deniedTitle : err.message} icon="!">
        <p className="u-bs">{denied ? c.deniedBody : err.message}</p>
      </Alert>
    )}
    {fb && <Alert tone={fb.tone} title={fb.message} icon={fb.tone === "ok" ? "✓" : "!"} />}
    {!loading && !err && (
      <>
        <section className="u-portal-stack" aria-labelledby="flags-heading">
          <h2 id="flags-heading" className="u-h2">{c.flagsTitle}</h2>
          {!flags.length ? <Card><p className="u-bs u-muted">{c.emptyFlags}</p></Card> : flags.map((flag) => (
            <Card key={flag.key} className="u-portal-flag-card u-portal-card-wrap">
              <div className="u-portal-flag-header">
                <div>
                  <h3 className="u-h3 u-portal-code"><bdi>{flag.key}</bdi></h3>
                  <p className="u-bs u-muted">{flag.description}</p>
                </div>
                <StatusChip tone={flag.enabled ? "ok" : "warn"} icon={flag.enabled ? "●" : "○"}>
                  {flag.enabled ? c.enabled : c.disabled}
                </StatusChip>
              </div>
              <TextField
                label={`${c.reasonLabel} · ${flag.key}`}
                placeholder={c.reasonPlaceholder}
                value={reasons[flag.key] ?? ""}
                error={reasonErrs[flag.key] || undefined}
                disabled={busyKey === flag.key}
                onChange={(e) => { setReasons((p) => ({ ...p, [flag.key]: e.target.value })); setReasonErrs((p) => ({ ...p, [flag.key]: "" })); }}
              />
              <div className="u-portal-actions">
                <Button variant={flag.enabled ? "danger" : "primary"} disabled={busyKey !== null} onClick={() => requestToggle(flag)}>
                  {flag.enabled ? c.disableBtn : c.enableBtn}
                </Button>
              </div>
              {pending?.key === flag.key && (
                <Alert tone="warn" title={c.confirmTitle} icon="!">
                  <p className="u-bs"><bdi>{pending.key}</bdi> → <strong>{pending.enabled ? c.enabled : c.disabled}</strong> ({pending.reason})</p>
                  <div className="u-portal-actions" style={{ marginTop: 8 }}>
                    <Button variant="danger" busy={busyKey === flag.key} onClick={() => void applyChange()}>{c.confirmYes}</Button>
                    <Button variant="secondary" disabled={busyKey === flag.key} onClick={() => setPending(null)}>{c.cancel}</Button>
                  </div>
                </Alert>
              )}
            </Card>
          ))}
        </section>

        <section className="u-portal-stack" aria-labelledby="metrics-heading">
          <h2 id="metrics-heading" className="u-h2">{c.metricsTitle}</h2>
          {!metricEntries.length ? <Card><p className="u-bs u-muted">{c.emptyMetrics}</p></Card> : (
            <div className="u-portal-metrics">
              {metricEntries.map(([k, v]) => (
                <Card key={k} className="u-kpi u-portal-card-wrap">
                  <span className="u-cap u-portal-code"><bdi>{k}</bdi></span>
                  <span className="u-num"><bdi>{typeof v === "object" && v !== null ? JSON.stringify(v) : String(v)}</bdi></span>
                </Card>
              ))}
            </div>
          )}
        </section>

        <AdminOperationsTabs locale={locale} />
      </>
    )}
  </div>;
}
