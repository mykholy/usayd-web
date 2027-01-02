"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { Alert, Button, Card, TextField, SelectField } from "@/components/ui/primitives";
import { createMvpClient, type AdminRecord } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { portalErrorMessage } from "@/components/portal/portal-mappers";
import "@/styles/admin-modules.css";

const copy = {
  ar: {
    heading: "إدارة المعلمين", searchLbl: "بحث عن المعلمين", statusLbl: "حالة النشر", verFilterLbl: "حالة الاعتماد",
    all: "الكل", published: "منشور", draft: "مسودة", verified: "معتمد", unverified: "غير معتمد",
    acctActive: "نشط", acctSuspended: "موقوف", acctUnknown: "غير محدد",
    createBtn: "إضافة معلم جديد", editBtn: "تعديل", verifyBtn: "اعتماد المعلم", revokeBtn: "إلغاء الاعتماد",
    save: "حفظ", confirmVerify: "تأكيد الاعتماد", confirmRevoke: "تأكيد إلغاء الاعتماد", cancel: "إلغاء",
    reasonLbl: "سبب التعديل الإداري (إلزامي)", reasonReq: "أدخل سبب التعديل قبل الحفظ.",
    success: "تم حفظ بيانات المعلم بنجاح.", verifySuccess: "تم اعتماد المعلم بنجاح.", revokeSuccess: "تم إلغاء اعتماد المعلم بنجاح.",
    empty: "لا توجد سجلات معلمين.", loading: "جارٍ التحميل...",
    nameEn: "الاسم (بالإنجليزية)", nameAr: "الاسم (بالعربية)", bioEn: "النبذة (بالإنجليزية)", bioAr: "النبذة (بالعربية)", languages: "اللغات (مفصولة بفواصل)", pubStatus: "منشور؟",
    userIdLbl: "معرف المستخدم (User ID)",
    tableHeaderName: "الاسم", tableHeaderBio: "النبذة", tableHeaderStatus: "النشر", tableHeaderVerify: "الاعتماد", tableHeaderAccount: "الحساب", tableHeaderActions: "الإجراءات",
    modalTitleCreate: "إضافة معلم جديد", modalTitleEdit: "تعديل بيانات المعلم",
    verifyModalTitle: "اعتماد ملف المعلم", revokeModalTitle: "إلغاء اعتماد ملف المعلم",
    verifyHint: "سيتم تسجيل وقت الاعتماد من الخادم وتحديث سجل التدقيق.", revokeHint: "سيتم إخفاء المعلم من الدليل العام حتى إعادة اعتماده.",
  },
  en: {
    heading: "Teachers Management", searchLbl: "Search teachers", statusLbl: "Publish Status", verFilterLbl: "Verification Status",
    all: "All", published: "Published", draft: "Draft", verified: "Verified", unverified: "Unverified",
    acctActive: "Active", acctSuspended: "Suspended", acctUnknown: "Unknown",
    createBtn: "Add new teacher", editBtn: "Edit", verifyBtn: "Verify", revokeBtn: "Revoke",
    save: "Save", confirmVerify: "Confirm Verification", confirmRevoke: "Confirm Revocation", cancel: "Cancel",
    reasonLbl: "Audit reason (required)", reasonReq: "Enter an audit reason before saving.",
    success: "Teacher record saved successfully.", verifySuccess: "Teacher verified successfully.", revokeSuccess: "Teacher verification revoked.",
    empty: "No teachers found.", loading: "Loading...",
    nameEn: "Display Name (EN)", nameAr: "Display Name (AR)", bioEn: "Bio (EN)", bioAr: "Bio (AR)", languages: "Languages (comma-separated)", pubStatus: "Published?",
    userIdLbl: "User ID (Integer)",
    tableHeaderName: "Name", tableHeaderBio: "Bio", tableHeaderStatus: "Publish", tableHeaderVerify: "Verification", tableHeaderAccount: "Account", tableHeaderActions: "Actions",
    modalTitleCreate: "Add New Teacher", modalTitleEdit: "Edit Teacher Record",
    verifyModalTitle: "Verify Teacher Profile", revokeModalTitle: "Revoke Teacher Verification",
    verifyHint: "The server will record the verification timestamp and append an immutable audit event.", revokeHint: "The teacher will be hidden from public discovery until verified again.",
  }
} as const;

type VerifyDialogState = {
  id: string;
  name: string;
  mode: "verify" | "revoke";
} | null;

function accountLabel(status: unknown, c: (typeof copy)["ar"] | (typeof copy)["en"]): { label: string; tone: string } {
  const normalized = typeof status === "string" ? status.toLowerCase() : "";
  if (normalized === "active") return { label: c.acctActive, tone: "ok" };
  if (normalized === "suspended") return { label: c.acctSuspended, tone: "err" };
  return { label: normalized || c.acctUnknown, tone: "neutral" };
}

export function AdminTeachersManager({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [rows, setRows] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [pubFilter, setPubFilter] = useState("");
  const [verFilter, setVerFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [userId, setUserId] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [bioEn, setBioEn] = useState("");
  const [bioAr, setBioAr] = useState("");
  const [languages, setLanguages] = useState("ar, en");
  const [isPublished, setIsPublished] = useState(true);
  const [reason, setReason] = useState("");
  const [verifyDialog, setVerifyDialog] = useState<VerifyDialogState>(null);
  const [verifyReason, setVerifyReason] = useState("");
  const [verifyErr, setVerifyErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const verifyDialogRef = useRef<HTMLDivElement>(null);
  const verifyTriggerRef = useRef<HTMLElement | null>(null);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape" && !busy) {
      if (modalOpen) setModalOpen(false);
      if (verifyDialog) setVerifyDialog(null);
      return;
    }
    if (e.key === "Tab" && verifyDialog && verifyDialogRef.current) {
      const focusable = Array.from(
        verifyDialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])"),
      );
      if (focusable.length === 0) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }
  }, [modalOpen, verifyDialog, busy]);

  useEffect(() => {
    if (verifyDialog) {
      verifyTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const timer = window.setTimeout(() => {
        const input = verifyDialogRef.current?.querySelector<HTMLElement>("input:not([disabled]), button:not([disabled])");
        input?.focus();
      }, 0);
      return () => {
        window.clearTimeout(timer);
        const target = verifyTriggerRef.current;
        if (target && target.isConnected) target.focus();
        else headingRef.current?.focus();
      };
    }
    return undefined;
  }, [verifyDialog]);

  useEffect(() => {
    if (modalOpen || verifyDialog) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen, verifyDialog, handleKeyDown]);

  useEffect(() => {
    let active = true;
    const q: Record<string, string | undefined> = {};
    if (search.trim()) q.search = search.trim();
    if (pubFilter !== "") q.is_published = pubFilter;
    if (verFilter !== "") q.verification_status = verFilter;
    createMvpClient({ locale }).listAdminResource("teachers", Object.keys(q).length ? q : undefined)
      .then((res) => { if (active) { setRows(res.data); setErr(null); setLoading(false); } })
      .catch((e) => { if (active) { setRows([]); setErr(portalErrorMessage(locale, e)); setLoading(false); } });
    return () => { active = false; };
  }, [locale, search, pubFilter, verFilter, tick]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) { setErr(c.reasonReq); return; }
    setBusy(true); setErr(null); setOk(null);
    try {
      const cl = createMvpClient({ locale });
      const langsArray = languages.split(",").map((s) => s.trim()).filter(Boolean);
      const body: Record<string, unknown> = {
        display_name_en: nameEn,
        display_name_ar: nameAr,
        bio_en: bioEn,
        bio_ar: bioAr,
        languages: langsArray.length ? langsArray : ["ar", "en"],
        is_published: isPublished,
      };
      if (!editingId) {
        body.user_id = parseInt(userId, 10);
      }
      if (editingId) await cl.updateAdminTeacher(editingId, body, reason);
      else await cl.createAdminTeacher(body, reason);
      setOk(c.success); setModalOpen(false); setReason(""); setUserId(""); setNameEn(""); setNameAr(""); setBioEn(""); setBioAr(""); setEditingId(null);
      setLoading(true); setTick((k) => k + 1);
    } catch (err: unknown) { setErr(portalErrorMessage(locale, err)); } finally { setBusy(false); }
  }

  async function handleVerifySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyDialog) return;
    if (!verifyReason.trim()) { setVerifyErr(c.reasonReq); return; }
    setBusy(true); setVerifyErr(null); setErr(null); setOk(null);
    try {
      const cl = createMvpClient({ locale });
      if (verifyDialog.mode === "verify") {
        await cl.verifyAdminTeacher(verifyDialog.id, verifyReason.trim());
        setOk(c.verifySuccess);
      } else {
        await cl.revokeAdminTeacherVerification(verifyDialog.id, verifyReason.trim());
        setOk(c.revokeSuccess);
      }
      setVerifyDialog(null);
      setVerifyReason("");
      setLoading(true);
      setTick((k) => k + 1);
    } catch (err: unknown) {
      setVerifyErr(portalErrorMessage(locale, err));
    } finally {
      setBusy(false);
    }
  }

  return <section className="u-portal-stack" aria-labelledby="teachers-mgr-heading">
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
      <h1 id="teachers-mgr-heading" ref={headingRef} tabIndex={-1} className="u-h1">{c.heading}</h1>
      <Button variant="primary" onClick={() => { setEditingId(null); setUserId(""); setNameEn(""); setNameAr(""); setBioEn(""); setBioAr(""); setLanguages("ar, en"); setIsPublished(true); setReason(""); setModalOpen(true); }}>{c.createBtn}</Button>
    </div>
    <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "flex-end" }}>
      <div style={{ flex: 2, minWidth: 220 }}><TextField label={c.searchLbl} value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <div style={{ flex: 1, minWidth: 160 }}>
        <SelectField label={c.statusLbl} value={pubFilter} onChange={(e) => setPubFilter(e.target.value)}>
          <option value="">{c.all}</option><option value="1">{c.published}</option><option value="0">{c.draft}</option>
        </SelectField>
      </div>
      <div style={{ flex: 1, minWidth: 160 }}>
        <SelectField label={c.verFilterLbl} value={verFilter} onChange={(e) => setVerFilter(e.target.value)}>
          <option value="">{c.all}</option><option value="verified">{c.verified}</option><option value="unverified">{c.unverified}</option>
        </SelectField>
      </div>
    </div>
    {err && <Alert tone="err" title={err} icon="!" />}
    {ok && <Alert tone="ok" title={ok} icon="✓" />}

    {modalOpen && <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
      <Card className="u-admin-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-modal-title">
        <h2 id="teacher-modal-title" className="u-h2" style={{ marginBlockEnd: 16 }}>{editingId ? c.modalTitleEdit : c.modalTitleCreate}</h2>
        <form onSubmit={handleSave} className="u-portal-stack">
          {!editingId && <TextField label={c.userIdLbl} type="number" value={userId} onChange={(e) => setUserId(e.target.value)} required />}
          <TextField label={c.nameEn} value={nameEn} onChange={(e) => setNameEn(e.target.value)} required />
          <TextField label={c.nameAr} value={nameAr} onChange={(e) => setNameAr(e.target.value)} required />
          <TextField label={c.bioEn} value={bioEn} onChange={(e) => setBioEn(e.target.value)} />
          <TextField label={c.bioAr} value={bioAr} onChange={(e) => setBioAr(e.target.value)} />
          <TextField label={c.languages} value={languages} onChange={(e) => setLanguages(e.target.value)} />
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <input type="checkbox" id="is_published_chk" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
            <label htmlFor="is_published_chk">{c.pubStatus}</label>
          </div>
          <TextField label={c.reasonLbl} value={reason} onChange={(e) => setReason(e.target.value)} required />
          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => !busy && setModalOpen(false)}>{c.cancel}</Button>
            <Button type="submit" variant="primary" busy={busy}>{c.save}</Button>
          </div>
        </form>
      </Card>
    </div>}

    {verifyDialog && <div ref={verifyDialogRef} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
      <Card className="u-admin-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-verify-modal-title">
        <h2 id="teacher-verify-modal-title" className="u-h2" style={{ marginBlockEnd: 8 }}>
          {verifyDialog.mode === "verify" ? c.verifyModalTitle : c.revokeModalTitle}
        </h2>
        <p className="u-bs u-muted" style={{ marginBlockEnd: 12 }}>
          <bdi>{verifyDialog.name}</bdi> — {verifyDialog.mode === "verify" ? c.verifyHint : c.revokeHint}
        </p>
        {verifyErr && <Alert tone="err" title={verifyErr} icon="!" />}
        <form onSubmit={handleVerifySubmit} className="u-portal-stack">
          <TextField label={c.reasonLbl} value={verifyReason} onChange={(e) => setVerifyReason(e.target.value)} required />
          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => !busy && setVerifyDialog(null)}>{c.cancel}</Button>
            <Button type="submit" variant="primary" busy={busy}>
              {verifyDialog.mode === "verify" ? c.confirmVerify : c.confirmRevoke}
            </Button>
          </div>
        </form>
      </Card>
    </div>}

    <div className="u-admin-tablebox" tabIndex={0} role="region" aria-label={`${c.heading} ${locale === "ar" ? "جدول البيانات" : "data table"}`}>
      {loading ? <p className="u-bs u-muted" style={{ padding: 20 }}>{c.loading}</p> : !rows.length ? <p className="u-bs u-muted" style={{ padding: 20 }}>{c.empty}</p> : (
        <table className="u-admin-table">
          <thead><tr><th>{c.tableHeaderName}</th><th>{c.tableHeaderBio}</th><th>{c.tableHeaderStatus}</th><th>{c.tableHeaderVerify}</th><th>{c.tableHeaderAccount}</th><th>{c.tableHeaderActions}</th></tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const id = String(r.id ?? i);
              const displayName = String(locale === "ar" ? (r.display_name_ar ?? r.display_name_en ?? r.name ?? "—") : (r.display_name_en ?? r.display_name_ar ?? r.name ?? "—"));
              const bioText = String(locale === "ar" ? (r.bio_ar ?? r.bio_en ?? r.bio ?? "—") : (r.bio_en ?? r.bio_ar ?? r.bio ?? "—"));
              const published = Boolean(r.is_published);
              const verified = Boolean(r.is_verified ?? r.verified_at);
              const acct = accountLabel(r.user_status, c);
              return <tr key={id}>
                <td><strong><bdi>{displayName}</bdi></strong></td>
                <td><bdi>{bioText}</bdi></td>
                <td><span className={`u-chip ${published ? "ok" : ""}`}>{published ? c.published : c.draft}</span></td>
                <td><span className={`u-chip ${verified ? "ok" : ""}`}>{verified ? c.verified : c.unverified}</span></td>
                <td><span className={`u-chip ${acct.tone === "ok" ? "ok" : acct.tone === "err" ? "err" : ""}`}>{acct.label}</span></td>
                <td style={{ textAlign: "end" }}>
                  <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
                    <Button variant="secondary" onClick={() => {
                      setVerifyErr(null);
                      setVerifyReason("");
                      setVerifyDialog({ id, name: displayName, mode: verified ? "revoke" : "verify" });
                    }}>{verified ? c.revokeBtn : c.verifyBtn}</Button>
                    <Button variant="secondary" onClick={() => {
                      setEditingId(id);
                      setNameEn(String(r.display_name_en ?? ""));
                      setNameAr(String(r.display_name_ar ?? ""));
                      setBioEn(String(r.bio_en ?? ""));
                      setBioAr(String(r.bio_ar ?? ""));
                      setLanguages(Array.isArray(r.languages) ? r.languages.join(", ") : String(r.languages ?? "ar, en"));
                      setIsPublished(Boolean(r.is_published));
                      setReason("");
                      setModalOpen(true);
                    }}>{c.editBtn}</Button>
                  </div>
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      )}
    </div>
  </section>;
}
