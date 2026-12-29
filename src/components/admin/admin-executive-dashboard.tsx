"use client";
import { useEffect, useState } from "react";
import { Alert, Button, Card, LoadingSkeleton } from "@/components/ui/primitives";
import { createMvpClient } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { classifyPortalError, portalErrorMessage, toPanelKind } from "@/components/portal/portal-mappers";
import { AdminConsole } from "@/components/portal/admin-console";
import { AdminOperationsTabs } from "@/components/portal/admin-operations-tabs";

const copy = {
  ar: {
    title: "لوحة القيادة التنفيذية للإدارة",
    sub: "مؤشرات الأداء الرئيسية والملخص التشغيلي الشامل.",
    kpiLearners: "إجمالي المتعلمين",
    kpiActiveLearners: "المتعلمون النشطون",
    kpiTeachers: "المعلمون المعتمدون",
    kpiPrograms: "البرامج النشطة",
    kpiSubscriptions: "الاشتراكات الفعالة",
    kpiBookings: "إجمالي الحجوزات",
    kpiPayments: "المدفوعات والمقبوضات",
    deniedTitle: "وصول مقيّد للإدارة",
    deniedBody: "يتطلب هذا القسم صلاحية مدير النظام.",
    loading: "جارٍ تحميل لوحة القيادة...",
    reload: "تحديث البيانات",
  },
  en: {
    title: "Executive Operations Dashboard",
    sub: "Key performance indicators and operational summary.",
    kpiLearners: "Total Learners",
    kpiActiveLearners: "Active Learners",
    kpiTeachers: "Verified Teachers",
    kpiPrograms: "Active Programs",
    kpiSubscriptions: "Active Subscriptions",
    kpiBookings: "Total Bookings",
    kpiPayments: "Payments & Revenue",
    deniedTitle: "Administrator access required",
    deniedBody: "This console is restricted to administrator sessions.",
    loading: "Loading executive dashboard...",
    reload: "Reload dashboard",
  },
} as const;

export function AdminExecutiveDashboard({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<{ kind: ReturnType<typeof classifyPortalError>; message: string } | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    const cl = createMvpClient({ locale });
    cl.getAdminSummary()
      .then((res) => { if (active) { setSummary(res); setLoading(false); } })
      .catch((e) => { if (active) { setSummary(null); setErr({ kind: classifyPortalError(e), message: portalErrorMessage(locale, e) }); setLoading(false); } });
    return () => { active = false; };
  }, [locale, tick]);

  const denied = err && toPanelKind(err.kind) === "denied";

  return <div className="u-portal-stack">
    <header className="u-portal-header">
      <h1 className="u-h1">{c.title}</h1>
      <p className="u-bs u-muted">{c.sub}</p>
      <div className="u-portal-actions">
        <Button variant="secondary" onClick={() => { setLoading(true); setErr(null); setTick((k) => k + 1); }}>{c.reload}</Button>
      </div>
    </header>

    {loading && <LoadingSkeleton label={c.loading} />}
    {!loading && err && (
      <Alert tone={denied ? "lock" : "err"} title={denied ? c.deniedTitle : err.message} icon="!">
        <p className="u-bs">{denied ? c.deniedBody : err.message}</p>
      </Alert>
    )}

    {!loading && !err && (
      <>
        <div className="u-admin-kpi-grid">
          <Card className="u-admin-kpi-card">
            <span className="u-cap u-muted">{c.kpiLearners}</span>
            <span className="u-num"><bdi>{String(summary?.total_learners ?? summary?.learners ?? 0)}</bdi></span>
          </Card>
          <Card className="u-admin-kpi-card">
            <span className="u-cap u-muted">{c.kpiActiveLearners}</span>
            <span className="u-num"><bdi>{String(summary?.active_learners ?? 0)}</bdi></span>
          </Card>
          <Card className="u-admin-kpi-card">
            <span className="u-cap u-muted">{c.kpiTeachers}</span>
            <span className="u-num"><bdi>{String(summary?.total_teachers ?? summary?.teachers ?? 0)}</bdi></span>
          </Card>
          <Card className="u-admin-kpi-card">
            <span className="u-cap u-muted">{c.kpiPrograms}</span>
            <span className="u-num"><bdi>{String(summary?.total_programs ?? summary?.programs ?? 0)}</bdi></span>
          </Card>
          <Card className="u-admin-kpi-card">
            <span className="u-cap u-muted">{c.kpiSubscriptions}</span>
            <span className="u-num"><bdi>{String(summary?.active_subscriptions ?? summary?.subscriptions ?? 0)}</bdi></span>
          </Card>
          <Card className="u-admin-kpi-card">
            <span className="u-cap u-muted">{c.kpiBookings}</span>
            <span className="u-num"><bdi>{String(summary?.total_bookings ?? summary?.bookings ?? 0)}</bdi></span>
          </Card>
        </div>

        {/* Embedded AdminConsole and AdminOperationsTabs for backward compatibility with E2E tests */}
        <AdminConsole locale={locale} />
        <AdminOperationsTabs locale={locale} />
      </>
    )}
  </div>;
}
