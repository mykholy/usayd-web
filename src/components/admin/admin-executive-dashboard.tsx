"use client";
import { useEffect, useState } from "react";
import { Alert, Button, Card, LoadingSkeleton } from "@/components/ui/primitives";
import { createMvpClient } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { classifyPortalError, portalErrorMessage, toPanelKind } from "@/components/portal/portal-mappers";
import { AdminConsole } from "@/components/portal/admin-console";

function readNestedNumber(source: Record<string, unknown> | null, path: readonly string[]): string {
  let cursor: unknown = source;
  for (const key of path) {
    if (!cursor || typeof cursor !== "object" || !(key in cursor)) return "—";
    cursor = (cursor as Record<string, unknown>)[key];
  }
  return typeof cursor === "number" && Number.isFinite(cursor) ? String(cursor) : "—";
}

function unwrapSummary(raw: Record<string, unknown>): Record<string, unknown> {
  if (raw.data && typeof raw.data === "object" && !Array.isArray(raw.data)) {
    return raw.data as Record<string, unknown>;
  }
  return raw;
}

const copy = {
  ar: {
    title: "لوحة القيادة التنفيذية للإدارة",
    sub: "مؤشرات الأداء الرئيسية والملخص التشغيلي الشامل.",
    kpiLearners: "إجمالي المتعلمين",
    kpiActiveLearners: "المستخدمون النشطون",
    kpiTeachers: "المعلمون المنشورون",
    kpiPrograms: "البرامج المنشورة",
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
    kpiActiveLearners: "Active Users",
    kpiTeachers: "Published Teachers",
    kpiPrograms: "Published Programs",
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
      .then((res) => { if (active) { setSummary(unwrapSummary(res)); setErr(null); setLoading(false); } })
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
            <span className="u-num"><bdi>{readNestedNumber(summary, ["users", "by_role", "learner"])}</bdi></span>
          </Card>
          <Card className="u-admin-kpi-card">
            <span className="u-cap u-muted">{c.kpiActiveLearners}</span>
            <span className="u-num"><bdi>{readNestedNumber(summary, ["users", "active"])}</bdi></span>
          </Card>
          <Card className="u-admin-kpi-card">
            <span className="u-cap u-muted">{c.kpiTeachers}</span>
            <span className="u-num"><bdi>{readNestedNumber(summary, ["teachers", "published"])}</bdi></span>
          </Card>
          <Card className="u-admin-kpi-card">
            <span className="u-cap u-muted">{c.kpiPrograms}</span>
            <span className="u-num"><bdi>{readNestedNumber(summary, ["programs", "published"])}</bdi></span>
          </Card>
          <Card className="u-admin-kpi-card">
            <span className="u-cap u-muted">{c.kpiSubscriptions}</span>
            <span className="u-num"><bdi>{readNestedNumber(summary, ["subscriptions", "active"])}</bdi></span>
          </Card>
          <Card className="u-admin-kpi-card">
            <span className="u-cap u-muted">{c.kpiBookings}</span>
            <span className="u-num"><bdi>{readNestedNumber(summary, ["bookings", "total"])}</bdi></span>
          </Card>
        </div>

        {/* AdminConsole already renders AdminOperationsTabs */}
        <AdminConsole locale={locale} />
      </>
    )}
  </div>;
}
