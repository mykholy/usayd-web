"use client";
import { useEffect, useState } from "react";
import { Alert, Button, Card } from "@/components/ui/primitives";
import { createStudentExtrasClient, type CreditEvent, type PaymentReceipt, type PaymentTransaction } from "@/lib/api/student-extras-client";
import type { Subscription } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { portalErrorMessage } from "./portal-mappers";

const copy = {
  ar: {
    title: "المدفوعات وسجل الائتمان",
    sub: "عرض سجل المدفوعات، الإيصالات، وسجل الرصيد الائتماني.",
    payments: "سجل المدفوعات",
    credits: "سجل الائتمان",
    noPayments: "لا توجد مدفوعات مسجلة.",
    noCredits: "لا توجد سجلات رصيد.",
    amount: "المبلغ",
    status: "الحالة",
    date: "التاريخ",
    receipt: "عرض الإيصال",
    details: "التفاصيل",
    detailTitle: "تفاصيل عملية الدفع",
    provider: "المزوّد",
    ref: "المرجع",
    close: "إغلاق",
    loading: "جاري التحميل...",
    receiptTitle: "إيصال الدفع الرسمي",
    receiptNo: "رقم الإيصال",
  },
  en: {
    title: "Payments & Credit History",
    sub: "View your payment transactions, receipts, and subscription credit ledger.",
    payments: "Payment Transactions",
    credits: "Subscription Credit History",
    noPayments: "No payment transactions recorded yet.",
    noCredits: "No credit history records.",
    amount: "Amount",
    status: "Status",
    date: "Date",
    receipt: "View Receipt",
    details: "Details",
    detailTitle: "Payment Details",
    provider: "Provider",
    ref: "Reference",
    close: "Close",
    loading: "Loading payments...",
    receiptTitle: "Official Payment Receipt",
    receiptNo: "Receipt No",
  },
} as const;

export function LearnerPayments({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [selectedSubId, setSelectedSubId] = useState<string>("");
  const [creditEvents, setCreditEvents] = useState<CreditEvent[]>([]);
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);
  const [detail, setDetail] = useState<PaymentTransaction | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const cl = createStudentExtrasClient({ locale });
    void Promise.allSettled([cl.listMyPayments(), cl.listSubscriptions()]).then(([pr, sr]) => {
      if (!active) return;
      if (pr.status === "fulfilled" && pr.value) setPayments(pr.value);
      if (sr.status === "fulfilled" && sr.value) {
        setSubscriptions(sr.value);
        if (sr.value[0]?.id) setSelectedSubId(String(sr.value[0].id));
      }
      if (pr.status === "rejected" && sr.status === "rejected") {
        setErr(portalErrorMessage(locale, pr.reason));
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [locale]);

  useEffect(() => {
    if (!selectedSubId) return;
    let active = true;
    const cl = createStudentExtrasClient({ locale });
    void cl.getCreditHistory(selectedSubId).then((res) => {
      if (!active) return;
      if (res && Array.isArray(res.events)) setCreditEvents(res.events);
    }).catch(() => { if (active) setCreditEvents([]); });
    return () => { active = false; };
  }, [selectedSubId, locale]);

  async function onViewReceipt(id: string | number) {
    try {
      const cl = createStudentExtrasClient({ locale });
      const r = await cl.getPaymentReceipt(String(id));
      setReceipt(r);
    } catch (e) {
      setErr(portalErrorMessage(locale, e));
    }
  }

  async function onViewDetail(id: string | number) {
    try {
      const cl = createStudentExtrasClient({ locale });
      const d = await cl.getPaymentDetail(String(id));
      setDetail(d);
    } catch (e) {
      setErr(portalErrorMessage(locale, e));
    }
  }

  if (loading) return <div className="u-portal-stack"><p className="u-muted">{c.loading}</p></div>;

  return (
    <div className="u-portal-stack">
      <header className="u-portal-header">
        <h1 className="u-h1">{c.title}</h1>
        <p className="u-bs u-muted">{c.sub}</p>
      </header>
      {err && <Alert tone="err" title={err} icon="!" />}

      <div className="u-portal-stack" style={{ gap: "2rem" }}>
        <Card className="u-portal-card-wrap">
          <h2 className="u-h2" style={{ marginBottom: "1rem" }}>{c.payments}</h2>
          {!payments.length ? (
            <p className="u-muted u-bs">{c.noPayments}</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: locale === "ar" ? "right" : "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)" }}>
                    <th style={{ padding: "0.75rem" }}>ID</th>
                    <th style={{ padding: "0.75rem" }}>{c.amount}</th>
                    <th style={{ padding: "0.75rem" }}>{c.status}</th>
                    <th style={{ padding: "0.75rem" }}>{c.date}</th>
                    <th style={{ padding: "0.75rem" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={String(p.id)} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "0.75rem", fontFamily: "monospace" }}>#{String(p.id).slice(0, 8)}</td>
                      <td style={{ padding: "0.75rem" }}>{p.currency_code} {(p.amount_minor / 100).toFixed(2)}</td>
                      <td style={{ padding: "0.75rem" }}><span className="u-badge">{p.status}</span></td>
                      <td style={{ padding: "0.75rem" }}>{p.created_at ? new Date(p.created_at).toLocaleDateString() : "—"}</td>
                      <td style={{ padding: "0.75rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                        <Button variant="secondary" onClick={() => void onViewDetail(p.id)}>{c.details}</Button>
                        <Button variant="secondary" onClick={() => void onViewReceipt(p.id)}>{c.receipt}</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="u-portal-card-wrap">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
            <h2 className="u-h2">{c.credits}</h2>
            {subscriptions.length > 0 && (
              <select className="u-select" value={selectedSubId} onChange={(e) => setSelectedSubId(e.target.value)} aria-label={c.credits}>
                {subscriptions.map((s) => (
                  <option key={String(s.id)} value={String(s.id)}>Sub #{String(s.id).slice(0, 8)} ({s.plan_code})</option>
                ))}
              </select>
            )}
          </div>
          {!creditEvents.length ? (
            <p className="u-muted u-bs">{c.noCredits}</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: locale === "ar" ? "right" : "left" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)" }}>
                    <th style={{ padding: "0.75rem" }}>Action</th>
                    <th style={{ padding: "0.75rem" }}>Subject</th>
                    <th style={{ padding: "0.75rem" }}>Reason</th>
                    <th style={{ padding: "0.75rem" }}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {creditEvents.map((ev) => (
                    <tr key={ev.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "0.75rem", fontWeight: 600 }}>{ev.action}</td>
                      <td style={{ padding: "0.75rem" }}>{ev.subject_type} #{ev.subject_id}</td>
                      <td style={{ padding: "0.75rem" }}>{ev.reason ?? "—"}</td>
                      <td style={{ padding: "0.75rem" }}>{ev.occurred_at ? new Date(ev.occurred_at).toLocaleString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {detail && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 16 }}>
          <Card role="dialog" aria-modal="true" aria-label={c.detailTitle} style={{ background: "var(--background)", maxWidth: "480px", width: "100%", padding: "2rem" }}>
            <h3 className="u-h3" style={{ marginBottom: "1rem" }}>{c.detailTitle}</h3>
            <p className="u-bs"><strong>ID:</strong> <bdi>#{String(detail.id)}</bdi></p>
            <p className="u-bs"><strong>{c.amount}:</strong> {detail.currency_code} {(detail.amount_minor / 100).toFixed(2)}</p>
            <p className="u-bs"><strong>{c.status}:</strong> {detail.status}</p>
            <p className="u-bs"><strong>{c.provider}:</strong> {detail.provider || "—"}</p>
            <p className="u-bs"><strong>{locale === "ar" ? "حالة الاسترداد" : "Refund status"}:</strong> {detail.refund_status ?? "—"}</p>
            <p className="u-bs"><strong>{locale === "ar" ? "الاشتراك" : "Subscription"}:</strong> <bdi>{detail.subscription_id !== undefined && detail.subscription_id !== null ? `#${String(detail.subscription_id)}` : "—"}</bdi></p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "1rem", marginTop: "1.5rem" }}>
              <Button variant="secondary" onClick={() => setDetail(null)}>{c.close}</Button>
            </div>
          </Card>
        </div>
      )}

      {receipt && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <Card style={{ background: "var(--background)", maxWidth: "500px", width: "100%", padding: "2rem" }}>
            <h3 className="u-h3" style={{ marginBottom: "1rem" }}>{c.receiptTitle}</h3>
            <p className="u-bs"><strong>{c.receiptNo}:</strong> {receipt.receipt_number}</p>
            <p className="u-bs"><strong>Paid at:</strong> {new Date(receipt.paid_at).toLocaleString()}</p>
            <p className="u-bs"><strong>Total:</strong> {receipt.currency_code} {(receipt.total_minor / 100).toFixed(2)}</p>
            <div style={{ margin: "1rem 0", borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                <span>Subtotal</span>
                <span>{receipt.currency_code} {(receipt.subtotal_minor / 100).toFixed(2)}</span>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "1rem", marginTop: "1.5rem" }}>
              <Button variant="secondary" onClick={() => setReceipt(null)}>{c.close}</Button>
              <Button variant="primary" onClick={() => window.print()}>{locale === "ar" ? "طباعة" : "Print"}</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
