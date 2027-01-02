"use client";
import { useEffect, useState, useCallback } from "react";
import { Alert, Button, Card, TextField, SelectField } from "@/components/ui/primitives";
import { createMvpClient, type AdminRecord } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { portalErrorMessage } from "@/components/portal/portal-mappers";
import "@/styles/admin-modules.css";

const copy = {
  ar: {
    heading: "إدارة البرامج وباقات الأسعار", progTab: "البرامج التعليمية", planTab: "باقات الأسعار",
    createProg: "إضافة برنامج جديد", createPlan: "إضافة باقة جديدة", edit: "تعديل", save: "حفظ", cancel: "إلغاء",
    reasonLbl: "سبب التعديل الإداري (إلزامي)", reasonReq: "أدخل سبب التعديل قبل الحفظ.", success: "تم الحفظ بنجاح.",
    titleEn: "العنوان (بالإنجليزية)", titleAr: "العنوان (بالعربية)", slug: "المعرف (Slug)", summaryEn: "الملخص (بالإنجليزية)", summaryAr: "الملخص (بالعربية)",
    descEn: "الوصف (بالإنجليزية)", descAr: "الوصف (بالعربية)", level: "المستوى", audience: "الجمهور", duration: "المدة (دقائق)",
    planCode: "رمز الباقة (Code)", priceEgp: "السعر (جنيه مصري)", lessonsPerMonth: "الدروس شهرياً", pubStatus: "منشور / فعال؟",
    loading: "جارٍ التحميل...", empty: "لا توجد سجلات.", tableTitle: "العنوان", tableSec: "التفاصيل / السعر", tableStatus: "الحالة",
    modalProgTitle: "إدارة البرنامج التعليمي", modalPlanTitle: "إدارة باقة الأسعار",
    beginner: "مبتدئ", intermediate: "متوسط", advanced: "متقدم", active: "نشط", draft: "مسودة"
  },
  en: {
    heading: "Programs & Pricing CMS", progTab: "Educational Programs", planTab: "Pricing Plans",
    createProg: "Create new program", createPlan: "Create new plan", edit: "Edit", save: "Save", cancel: "Cancel",
    reasonLbl: "Audit reason (required)", reasonReq: "Enter an audit reason before saving.", success: "Saved successfully.",
    titleEn: "Title (EN)", titleAr: "Title (AR)", slug: "Slug", summaryEn: "Summary (EN)", summaryAr: "Summary (AR)",
    descEn: "Description (EN)", descAr: "Description (AR)", level: "Level", audience: "Audience", duration: "Duration (minutes)",
    planCode: "Plan Code", priceEgp: "Price (EGP)", lessonsPerMonth: "Lessons per Month", pubStatus: "Active / Published?",
    loading: "Loading...", empty: "No records found.", tableTitle: "Title", tableSec: "Details / Price", tableStatus: "Status",
    modalProgTitle: "Educational Program Management", modalPlanTitle: "Pricing Plan Management",
    beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced", active: "Active", draft: "Draft"
  }
} as const;

export function AdminProgramsManager({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [subTab, setSubTab] = useState<"programs" | "pricing-plans">("programs");
  const [rows, setRows] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Program fields
  const [titleEn, setTitleEn] = useState("");
  const [titleAr, setTitleAr] = useState("");
  const [slug, setSlug] = useState("");
  const [summaryEn, setSummaryEn] = useState("");
  const [summaryAr, setSummaryAr] = useState("");
  const [descEn, setDescEn] = useState("");
  const [descAr, setDescAr] = useState("");
  const [level, setLevel] = useState("beginner");
  const [audience, setAudience] = useState("all");
  const [duration, setDuration] = useState("30");
  const [isPublished, setIsPublished] = useState(true);

  // Plan fields
  const [planCode, setPlanCode] = useState("");
  const [unitAmount, setUnitAmount] = useState("400");
  const [lessonsPerMonth, setLessonsPerMonth] = useState("4");

  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape" && modalOpen && !busy) {
      setModalOpen(false);
    }
  }, [modalOpen, busy]);

  useEffect(() => {
    if (modalOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen, handleKeyDown]);

  useEffect(() => {
    let active = true;
    createMvpClient({ locale }).listAdminResource(subTab)
      .then((res) => { if (active) { setRows(res.data); setErr(null); setLoading(false); } })
      .catch((e) => { if (active) { setRows([]); setErr(portalErrorMessage(locale, e)); setLoading(false); } });
    return () => { active = false; };
  }, [locale, subTab, tick]);

  function handleSubTabSwitch(nextTab: "programs" | "pricing-plans") {
    if (subTab === nextTab) return;
    setLoading(true);
    setErr(null);
    setOk(null);
    setSubTab(nextTab);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) { setErr(c.reasonReq); return; }
    setBusy(true); setErr(null); setOk(null);
    try {
      const cl = createMvpClient({ locale });
      if (subTab === "programs") {
        const body = {
          slug: slug || titleEn.toLowerCase().replace(/\s+/g, "-"),
          title_en: titleEn,
          title_ar: titleAr,
          summary_en: summaryEn || titleEn,
          summary_ar: summaryAr || titleAr,
          description_en: descEn || titleEn,
          description_ar: descAr || titleAr,
          level,
          audience,
          duration_minutes: parseInt(duration, 10) || 30,
          is_published: isPublished,
        };
        if (editingId) await cl.updateAdminProgram(editingId, body, reason);
        else await cl.createAdminProgram(body, reason);
      } else {
        const unitAmountMinor = Math.round(parseFloat(unitAmount || "0") * 100);
        const body = {
          code: planCode || titleEn.toLowerCase().replace(/\s+/g, "-"),
          name_en: titleEn,
          name_ar: titleAr,
          unit_amount_minor: unitAmountMinor,
          fraction_digits: 2,
          lessons_per_month: parseInt(lessonsPerMonth, 10) || 4,
          currency_code: "EGP",
          market_code: "EG",
          is_active: isPublished,
        };
        if (editingId) await cl.updateAdminPricingPlan(editingId, body, reason);
        else await cl.createAdminPricingPlan(body, reason);
      }
      setOk(c.success); setModalOpen(false); setReason(""); setTitleEn(""); setTitleAr(""); setSlug(""); setEditingId(null);
      setLoading(true); setTick((k) => k + 1);
    } catch (err: unknown) { setErr(portalErrorMessage(locale, err)); } finally { setBusy(false); }
  }

  return <section className="u-portal-stack" aria-labelledby="prog-mgr-heading">
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
      <h1 id="prog-mgr-heading" className="u-h1">{c.heading}</h1>
      <Button variant="primary" onClick={() => {
        setEditingId(null);
        setTitleEn(""); setTitleAr(""); setSlug(""); setSummaryEn(""); setSummaryAr(""); setDescEn(""); setDescAr("");
        setLevel("beginner"); setAudience("all"); setDuration("30"); setIsPublished(true);
        setPlanCode(""); setUnitAmount("400"); setLessonsPerMonth("4"); setReason(""); setModalOpen(true);
      }}>{subTab === "programs" ? c.createProg : c.createPlan}</Button>
    </div>
    <div className="u-portal-actions">
      <Button variant={subTab === "programs" ? "primary" : "secondary"} onClick={() => handleSubTabSwitch("programs")}>{c.progTab}</Button>
      <Button variant={subTab === "pricing-plans" ? "primary" : "secondary"} onClick={() => handleSubTabSwitch("pricing-plans")}>{c.planTab}</Button>
    </div>
    {err && <Alert tone="err" title={err} icon="!" />}
    {ok && <Alert tone="ok" title={ok} icon="✓" />}

    {modalOpen && <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
      <Card className="u-admin-modal" role="dialog" aria-modal="true" aria-labelledby="prog-plan-modal-title">
        <h2 id="prog-plan-modal-title" className="u-h2" style={{ marginBlockEnd: 16 }}>{subTab === "programs" ? c.modalProgTitle : c.modalPlanTitle}</h2>
        <form onSubmit={handleSave} className="u-portal-stack">
          <TextField label={c.titleEn} value={titleEn} onChange={(e) => setTitleEn(e.target.value)} required />
          <TextField label={c.titleAr} value={titleAr} onChange={(e) => setTitleAr(e.target.value)} required />
          {subTab === "programs" ? (
            <>
              <TextField label={c.slug} value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="e.g. quran-memorization" />
              <TextField label={c.summaryEn} value={summaryEn} onChange={(e) => setSummaryEn(e.target.value)} />
              <TextField label={c.summaryAr} value={summaryAr} onChange={(e) => setSummaryAr(e.target.value)} />
              <TextField label={c.descEn} value={descEn} onChange={(e) => setDescEn(e.target.value)} />
              <TextField label={c.descAr} value={descAr} onChange={(e) => setDescAr(e.target.value)} />
              <SelectField label={c.level} value={level} onChange={(e) => setLevel(e.target.value)}>
                <option value="beginner">{c.beginner}</option><option value="intermediate">{c.intermediate}</option><option value="advanced">{c.advanced}</option>
              </SelectField>
              <TextField label={c.duration} type="number" min="15" max="240" value={duration} onChange={(e) => setDuration(e.target.value)} required />
            </>
          ) : (
            <>
              <TextField label={c.planCode} value={planCode} onChange={(e) => setPlanCode(e.target.value)} placeholder="e.g. quran-4" required />
              <TextField label={c.priceEgp} type="number" step="0.01" value={unitAmount} onChange={(e) => setUnitAmount(e.target.value)} required />
              <TextField label={c.lessonsPerMonth} type="number" min="1" max="60" value={lessonsPerMonth} onChange={(e) => setLessonsPerMonth(e.target.value)} required />
            </>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <input type="checkbox" id="pub_active_chk" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
            <label htmlFor="pub_active_chk">{c.pubStatus}</label>
          </div>
          <TextField label={c.reasonLbl} value={reason} onChange={(e) => setReason(e.target.value)} required />
          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => !busy && setModalOpen(false)}>{c.cancel}</Button>
            <Button type="submit" variant="primary" busy={busy}>{c.save}</Button>
          </div>
        </form>
      </Card>
    </div>}

    <div className="u-admin-tablebox" tabIndex={0} role="region" aria-label={`${c.heading} ${locale === "ar" ? "جدول البيانات" : "data table"}`}>
      {loading ? <p className="u-bs u-muted" style={{ padding: 20 }}>{c.loading}</p> : !rows.length ? <p className="u-bs u-muted" style={{ padding: 20 }}>{c.empty}</p> : (
        <table className="u-admin-table">
          <thead><tr><th>{c.tableTitle}</th><th>{c.tableSec}</th><th>{c.tableStatus}</th><th>{locale === "ar" ? "الإجراءات" : "Actions"}</th></tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const id = String(r.id ?? i);
              const name = String(r.title_en ?? r.name_en ?? r.title ?? "—");
              const secondary = subTab === "programs" ? String(r.level ?? "—") : `${((Number(r.unit_amount_minor ?? r.price_amount ?? 0)) / 100).toFixed(2)} EGP`;
              const active = Boolean(r.is_published ?? r.is_active);
              return <tr key={id}>
                <td><strong><bdi>{name}</bdi></strong></td>
                <td><bdi>{secondary}</bdi></td>
                <td>{active ? c.active : c.draft}</td>
                <td style={{ textAlign: "end" }}>
                  <Button variant="secondary" onClick={() => {
                    setEditingId(id);
                    setTitleEn(name);
                    setTitleAr(String(r.title_ar ?? r.name_ar ?? ""));
                    if (subTab === "programs") {
                      setSlug(String(r.slug ?? ""));
                      setSummaryEn(String(r.summary_en ?? ""));
                      setSummaryAr(String(r.summary_ar ?? ""));
                      setDescEn(String(r.description_en ?? ""));
                      setDescAr(String(r.description_ar ?? ""));
                      setLevel(String(r.level ?? "beginner"));
                      setDuration(String(r.duration_minutes ?? "30"));
                      setIsPublished(Boolean(r.is_published));
                    } else {
                      setPlanCode(String(r.code ?? ""));
                      setUnitAmount(String((Number(r.unit_amount_minor ?? 0) / 100).toFixed(2)));
                      setLessonsPerMonth(String(r.lessons_per_month ?? "4"));
                      setIsPublished(Boolean(r.is_active));
                    }
                    setReason("");
                    setModalOpen(true);
                  }}>{c.edit}</Button>
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      )}
    </div>
  </section>;
}
