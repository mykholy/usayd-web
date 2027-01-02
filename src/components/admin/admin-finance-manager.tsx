"use client";
import { useEffect, useState, useCallback } from "react";
import { Alert, Button, Card, TextField, SelectField } from "@/components/ui/primitives";
import { createMvpClient, type AdminRecord } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { portalErrorMessage } from "@/components/portal/portal-mappers";
import "@/styles/admin-modules.css";

const copy = {
  ar: {
    banner: "تنبيه تشغيلي: نظام الدفع الحقيقي متوقف / وضع التجربة (Sandbox) فقط مفعل.",
    heading: "إدارة المالية والمدفوعات والاشتراكات", subTab: "الاشتراكات", payTab: "المدفوعات",
    refundBtn: "قرار الاسترداد", editSubBtn: "تعديل الاشتراك", approve: "قبول الاسترداد", reject: "رفض الاسترداد", save: "حفظ", cancel: "إلغاء",
    reasonLbl: "سبب التدقيق المالي (إلزامي)", reasonReq: "أدخل سبب التدقيق قبل اتخاذ القرار.", success: "تم تنفيذ القرار بنجاح.",
    loading: "جارٍ التحميل...", empty: "لا توجد سجلات مالية.",
    thId: "المعرف", thPrimary: "الخطة / المبلغ · الحالة", thMeta: "تفاصيل الرصيد / الاسترداد",
    modalRefundTitle: "قرار الاسترداد المالي", modalSubTitle: "تعديل الاشتراك والرصيد",
    statusLbl: "حالة الاشتراك", creditsDeltaLbl: "تعديل الرصيد (Credits Delta: -50 إلى 50)",
    decisionLbl: "القرار", active: "نشط", suspended: "موقوف", cancelled: "ملغي", expired: "منتهي",
    creditsPrefix: "الرصيد:", refundStatusPrefix: "حالة الاسترداد:"
  },
  en: {
    banner: "Operational Notice: Live payment gateway is OFF / Sandbox-only mode active.",
    heading: "Finance, Subscriptions & Payments", subTab: "Subscriptions", payTab: "Payments",
    refundBtn: "Refund decision", editSubBtn: "Edit Subscription", approve: "Approve refund", reject: "Reject refund", save: "Save", cancel: "Cancel",
    reasonLbl: "Audit reason (required)", reasonReq: "Enter an audit reason before proceeding.", success: "Decision recorded successfully.",
    loading: "Loading...", empty: "No financial records found.",
    thId: "ID", thPrimary: "Plan / Amount · Status", thMeta: "Credits / Refund Details",
    modalRefundTitle: "Financial Refund Decision", modalSubTitle: "Edit Subscription & Credits",
    statusLbl: "Subscription Status", creditsDeltaLbl: "Credits Delta (-50 to 50)",
    decisionLbl: "Decision", active: "Active", suspended: "Suspended", cancelled: "Cancelled", expired: "Expired",
    creditsPrefix: "Credits:", refundStatusPrefix: "Refund Status:"
  }
} as const;

export function AdminFinanceManager({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [subTab, setSubTab] = useState<"subscriptions" | "payments">("subscriptions");
  const [rows, setRows] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  // Refund modal state
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const [decision, setDecision] = useState<"approve" | "reject">("approve");

  // Edit Subscription modal state
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [subStatus, setSubStatus] = useState("active");
  const [creditsDelta, setCreditsDelta] = useState("0");

  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape" && (refundModalOpen || subModalOpen) && !busy) {
      setRefundModalOpen(false);
      setSubModalOpen(false);
    }
  }, [refundModalOpen, subModalOpen, busy]);

  useEffect(() => {
    if (refundModalOpen || subModalOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [refundModalOpen, subModalOpen, handleKeyDown]);

  useEffect(() => {
    let active = true;
    createMvpClient({ locale }).listAdminResource(subTab)
      .then((res) => { if (active) { setRows(res.data); setErr(null); setLoading(false); } })
      .catch((e) => { if (active) { setRows([]); setErr(portalErrorMessage(locale, e)); setLoading(false); } });
    return () => { active = false; };
  }, [locale, subTab, tick]);

  function handleSubTabSwitch(nextTab: "subscriptions" | "payments") {
    if (subTab === nextTab) return;
    setLoading(true);
    setErr(null);
    setOk(null);
    setSubTab(nextTab);
  }

  async function handleRefundDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPaymentId) return;
    if (!reason.trim()) { setErr(c.reasonReq); return; }
    setBusy(true); setErr(null); setOk(null);
    try {
      const cl = createMvpClient({ locale });
      await cl.refundDecisionPayment(selectedPaymentId, { decision }, reason);
      setOk(c.success); setRefundModalOpen(false); setSelectedPaymentId(null); setReason("");
      setLoading(true); setTick((k) => k + 1);
    } catch (err: unknown) { setErr(portalErrorMessage(locale, err)); } finally { setBusy(false); }
  }

  async function handleSubUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSubId) return;
    if (!reason.trim()) { setErr(c.reasonReq); return; }
    setBusy(true); setErr(null); setOk(null);
    try {
      const cl = createMvpClient({ locale });
      const body = {
        status: subStatus,
        credits_delta: parseInt(creditsDelta, 10) || 0,
      };
      await cl.updateAdminSubscription(selectedSubId, body, reason);
      setOk(c.success); setSubModalOpen(false); setSelectedSubId(null); setReason("");
      setLoading(true); setTick((k) => k + 1);
    } catch (err: unknown) { setErr(portalErrorMessage(locale, err)); } finally { setBusy(false); }
  }

  return <section className="u-portal-stack" aria-labelledby="finance-mgr-heading">
    <div className="u-admin-banner" role="region" aria-label="Gateway status">
      <span aria-hidden="true" style={{ fontSize: "1.25rem" }}>ℹ️</span>
      <p style={{ margin: 0, fontWeight: 500 }}>{c.banner}</p>
    </div>
    <h1 id="finance-mgr-heading" className="u-h1">{c.heading}</h1>
    <div className="u-portal-actions">
      <Button variant={subTab === "subscriptions" ? "primary" : "secondary"} onClick={() => handleSubTabSwitch("subscriptions")}>{c.subTab}</Button>
      <Button variant={subTab === "payments" ? "primary" : "secondary"} onClick={() => handleSubTabSwitch("payments")}>{c.payTab}</Button>
    </div>
    {err && <Alert tone="err" title={err} icon="!" />}
    {ok && <Alert tone="ok" title={ok} icon="✓" />}

    {refundModalOpen && <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
      <Card className="u-admin-modal" role="dialog" aria-modal="true" aria-labelledby="refund-modal-title">
        <h2 id="refund-modal-title" className="u-h2" style={{ marginBlockEnd: 16 }}>{c.modalRefundTitle}</h2>
        <form onSubmit={handleRefundDecision} className="u-portal-stack">
          <SelectField label={c.decisionLbl} value={decision} onChange={(e) => setDecision(e.target.value as "approve" | "reject")}>
            <option value="approve">{c.approve}</option><option value="reject">{c.reject}</option>
          </SelectField>
          <TextField label={c.reasonLbl} value={reason} onChange={(e) => setReason(e.target.value)} required />
          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => !busy && setRefundModalOpen(false)}>{c.cancel}</Button>
            <Button type="submit" variant="primary" busy={busy}>{c.save}</Button>
          </div>
        </form>
      </Card>
    </div>}

    {subModalOpen && <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
      <Card className="u-admin-modal" role="dialog" aria-modal="true" aria-labelledby="sub-modal-title">
        <h2 id="sub-modal-title" className="u-h2" style={{ marginBlockEnd: 16 }}>{c.modalSubTitle}</h2>
        <form onSubmit={handleSubUpdate} className="u-portal-stack">
          <SelectField label={c.statusLbl} value={subStatus} onChange={(e) => setSubStatus(e.target.value)}>
            <option value="active">{c.active}</option>
            <option value="suspended">{c.suspended}</option>
            <option value="cancelled">{c.cancelled}</option>
            <option value="expired">{c.expired}</option>
          </SelectField>
          <TextField label={c.creditsDeltaLbl} type="number" min="-50" max="50" value={creditsDelta} onChange={(e) => setCreditsDelta(e.target.value)} required />
          <TextField label={c.reasonLbl} value={reason} onChange={(e) => setReason(e.target.value)} required />
          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => !busy && setSubModalOpen(false)}>{c.cancel}</Button>
            <Button type="submit" variant="primary" busy={busy}>{c.save}</Button>
          </div>
        </form>
      </Card>
    </div>}

    <div className="u-admin-tablebox" tabIndex={0} role="region" aria-label={`${c.heading} ${locale === "ar" ? "جدول البيانات" : "data table"}`}>
      {loading ? <p className="u-bs u-muted" style={{ padding: 20 }}>{c.loading}</p> : !rows.length ? <p className="u-bs u-muted" style={{ padding: 20 }}>{c.empty}</p> : (
        <table className="u-admin-table">
          <thead><tr><th>{c.thId}</th><th>{c.thPrimary}</th><th>{c.thMeta}</th><th>{locale === "ar" ? "الإجراءات" : "Actions"}</th></tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const id = String(r.id ?? i);
              const primary = subTab === "subscriptions" ? `${String(r.plan_code ?? "plan")} · ${String(r.status ?? "")}` : `${((Number(r.amount_minor ?? r.amount ?? 0)) / 100).toFixed(2)} EGP · ${String(r.status ?? "")}`;
              const meta = subTab === "subscriptions" ? `${c.creditsPrefix} ${String(r.credits_remaining ?? "—")}` : `${c.refundStatusPrefix} ${String(r.refund_status ?? "none")}`;
              return <tr key={id}>
                <td><strong><bdi>#{id}</bdi></strong></td>
                <td><bdi>{primary}</bdi></td>
                <td><bdi>{meta}</bdi></td>
                <td style={{ textAlign: "end" }}>
                  {subTab === "subscriptions" && (
                    <Button variant="secondary" onClick={() => {
                      setSelectedSubId(id);
                      setSubStatus(String(r.status ?? "active"));
                      setCreditsDelta("0");
                      setReason("");
                      setSubModalOpen(true);
                    }}>{c.editSubBtn}</Button>
                  )}
                  {subTab === "payments" && r.refund_status === "requested" && (
                    <Button variant="secondary" onClick={() => {
                      setSelectedPaymentId(id);
                      setDecision("approve");
                      setReason("");
                      setRefundModalOpen(true);
                    }}>{c.refundBtn}</Button>
                  )}
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      )}
    </div>
  </section>;
}
