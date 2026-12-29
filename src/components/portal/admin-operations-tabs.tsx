"use client";
import { useEffect, useState } from "react";
import { Alert, Button, Card, SelectField, TextField } from "@/components/ui/primitives";
import { createMvpClient, type AdminRecord } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { portalErrorMessage } from "./portal-mappers";

type Resource = "users" | "teachers" | "programs" | "pricing-plans" | "bookings" | "subscriptions" | "payments" | "reports" | "audit-events";
const TABS: readonly Resource[] = ["users", "teachers", "programs", "pricing-plans", "bookings", "subscriptions", "payments", "reports", "audit-events"];

const copy = {
  ar: {
    heading: "إدارة العمليات والبيانات", roleAll: "كل الأدوار", roleLearner: "متعلم", roleTeacher: "معلم", roleAdmin: "مدير",
    statusAll: "كل الحالات", statusActive: "نشط", statusSuspended: "موقوف", statusPending: "قيد الانتظار",
    searchPlaceholder: "بحث بالسجلات...", searchLabel: "بحث",
    empty: "لا توجد سجلات بعد.", reasonLbl: "سبب التعديل الإداري (إلزامي)", reasonReq: "أدخل سبب التعديل قبل الإرسال.",
    publish: "نشر / تفعيل", unpublish: "إيقاف", saved: "تم تنفيذ العملية الإدارية بنجاح.", loading: "جارٍ التحميل...",
    labels: { users: "المستخدمون", teachers: "المعلمون", programs: "البرامج", "pricing-plans": "الباقات", bookings: "الحجوزات", subscriptions: "الاشتراكات", payments: "المدفوعات", reports: "التقارير", "audit-events": "سجل التدقيق" },
  },
  en: {
    heading: "Operations data explorer", roleAll: "All roles", roleLearner: "Learner", roleTeacher: "Teacher", roleAdmin: "Admin",
    statusAll: "All statuses", statusActive: "Active", statusSuspended: "Suspended", statusPending: "Pending",
    searchPlaceholder: "Search records...", searchLabel: "Search",
    empty: "No records found yet.", reasonLbl: "Audit reason (required)", reasonReq: "Enter an audit reason before saving.",
    publish: "Publish / Activate", unpublish: "Unpublish / Pause", saved: "Admin update saved.", loading: "Loading...",
    labels: { users: "Users", teachers: "Teachers", programs: "Programs", "pricing-plans": "Plans", bookings: "Bookings", subscriptions: "Subscriptions", payments: "Payments", reports: "Reports", "audit-events": "Audit logs" },
  },
} as const;

export function AdminOperationsTabs({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [tab, setTab] = useState<Resource>("users");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    const q: Record<string, string | undefined> = {};
    if (role) q.role = role;
    if (status) q.status = status;
    if (search.trim()) q.search = search.trim();

    createMvpClient({ locale }).listAdminResource(tab, Object.keys(q).length ? q : undefined)
      .then((res) => { if (active) { setRows(res.data); setErr(null); setLoading(false); } })
      .catch((e) => { if (active) { setRows([]); setErr(portalErrorMessage(locale, e)); setLoading(false); } });
    return () => { active = false; };
  }, [locale, tab, role, status, search, tick]);

  function switchTab(next: Resource) {
    setLoading(true); setErr(null); setOk(null); setTab(next); setRole(""); setStatus(""); setSearch("");
  }

  async function toggleFlag(row: AdminRecord, field: "is_published" | "is_active") {
    const id = String(row.id ?? ""); if (!id) return;
    if (!reason.trim()) { setErr(c.reasonReq); return; }
    setBusyId(id); setErr(null); setOk(null);
    try {
      const cl = createMvpClient({ locale }), body = { [field]: !row[field] };
      if (tab === "programs") await cl.updateAdminProgram(id, body, reason);
      else if (tab === "pricing-plans") await cl.updateAdminPricingPlan(id, body, reason);
      else if (tab === "teachers") await cl.updateAdminTeacher(id, body, reason);
      setOk(c.saved); setReason(""); setLoading(true); setTick((k) => k + 1);
    } catch (e) { setErr(portalErrorMessage(locale, e)); } finally { setBusyId(null); }
  }

  const mutable = tab === "programs" || tab === "pricing-plans" || tab === "teachers";
  const flagField: "is_published" | "is_active" = tab === "pricing-plans" ? "is_active" : "is_published";

  return <section className="u-portal-stack" aria-labelledby="ops-tabs-heading">
    <h2 id="ops-tabs-heading" className="u-h2">{c.heading}</h2>
    <div className="u-portal-actions" role="tablist" aria-label={c.heading}>
      {TABS.map((t) => (
        <Button key={t} type="button" role="tab" aria-selected={tab === t} variant={tab === t ? "primary" : "secondary"} onClick={() => switchTab(t)}>
          {c.labels[t]}
        </Button>
      ))}
    </div>
    <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "flex-end" }}>
      {tab === "users" && (
        <div style={{ flex: 1, minWidth: 200 }}>
          <SelectField label={c.labels.users} value={role} onChange={(e) => { setLoading(true); setRole(e.target.value); setErr(null); }}>
            <option value="">{c.roleAll}</option><option value="learner">{c.roleLearner}</option><option value="teacher">{c.roleTeacher}</option><option value="admin">{c.roleAdmin}</option>
          </SelectField>
        </div>
      )}
      {(tab === "users" || tab === "bookings" || tab === "subscriptions" || tab === "payments" || tab === "reports") && (
        <div style={{ flex: 1, minWidth: 200 }}>
          <SelectField label={locale === "ar" ? "حالة السجل" : "Record Status"} value={status} onChange={(e) => { setLoading(true); setStatus(e.target.value); setErr(null); }}>
            <option value="">{c.statusAll}</option><option value="active">{c.statusActive}</option><option value="suspended">{c.statusSuspended}</option><option value="pending">{c.statusPending}</option>
          </SelectField>
        </div>
      )}
      <div style={{ flex: 2, minWidth: 250 }}>
        <TextField label={c.searchLabel} placeholder={c.searchPlaceholder} value={search} onChange={(e) => { setSearch(e.target.value); setErr(null); }} />
      </div>
    </div>
    {mutable && <TextField label={c.reasonLbl} value={reason} onChange={(e) => setReason(e.target.value)} />}
    {err && <Alert tone="err" title={err} icon="!" />}
    {ok && <Alert tone="ok" title={ok} icon="✓" />}
    <Card className="u-portal-card-wrap">
      {loading ? <p className="u-bs u-muted">{c.loading}</p> : !rows.length ? <p className="u-bs u-muted">{c.empty}</p> : (
        <ul className="u-list" style={{ listStyle: "none", margin: 0, padding: 0 }}>{rows.map((r, i) => {
          const id = String(r.id ?? i);
          const title = String(r.action ?? r.title_en ?? r.display_name_en ?? r.name ?? r.code ?? r.plan_code ?? r.email ?? `#${id}`);
          const profileFields = [
            r.phone ? String(r.phone) : "",
            r.country ? String(r.country) : "",
            r.locale ? String(r.locale) : "",
            r.timezone ? String(r.timezone) : "",
          ].filter(Boolean).join(" · ");
          const sub = [
            profileFields,
            r.subject_type ? `${String(r.subject_type)}#${String(r.subject_id ?? "")}` : "",
            r.purpose ? String(r.purpose) : "",
            r.email && r.name ? String(r.email) : "",
            r.action ? "" : String(r.status ?? r.role ?? r.market_code ?? (r[flagField] ? "active" : "draft")),
          ].filter(Boolean).join(" · ");
          return <li key={id} className="u-li u-portal-booking-item">
            <div><strong><bdi>{title}</bdi></strong><p className="u-cap u-muted"><bdi>#{id} · {sub}</bdi></p></div>
            {mutable && <Button variant="secondary" busy={busyId === id} onClick={() => void toggleFlag(r, flagField)}>{r[flagField] ? c.unpublish : c.publish}</Button>}
          </li>;
        })}</ul>
      )}
    </Card>
  </section>;
}
