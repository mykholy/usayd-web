"use client";
import { useEffect, useState, useCallback } from "react";
import { Alert, Button, Card, TextField, SelectField } from "@/components/ui/primitives";
import { createMvpClient, type AdminRecord } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { portalErrorMessage } from "@/components/portal/portal-mappers";
import "@/styles/admin-modules.css";

const copy = {
  ar: {
    heading: "إدارة المعلمين", searchLbl: "بحث عن المعلمين", statusLbl: "حالة النشر", all: "الكل", published: "منشور", draft: "مسودة",
    createBtn: "إضافة معلم جديد", editBtn: "تعديل", save: "حفظ", cancel: "إلغاء", reasonLbl: "سبب التعديل الإداري (إلزامي)",
    reasonReq: "أدخل سبب التعديل قبل الحفظ.", success: "تم حفظ بيانات المعلم بنجاح.", empty: "لا توجد سجلات معلمين.", loading: "جارٍ التحميل...",
    nameEn: "الاسم (بالإنجليزية)", nameAr: "الاسم (بالعربية)", bioEn: "النبذة (بالإنجليزية)", bioAr: "النبذة (بالعربية)", languages: "اللغات (مفصولة بفواصل)", pubStatus: "منشور؟",
    userIdLbl: "معرف المستخدم (User ID)",
    tableHeaderName: "الاسم", tableHeaderBio: "النبذة", tableHeaderStatus: "الحالة", modalTitleCreate: "إضافة معلم جديد", modalTitleEdit: "تعديل بيانات المعلم"
  },
  en: {
    heading: "Teachers Management", searchLbl: "Search teachers", statusLbl: "Publish Status", all: "All", published: "Published", draft: "Draft",
    createBtn: "Add new teacher", editBtn: "Edit", save: "Save", cancel: "Cancel", reasonLbl: "Audit reason (required)",
    reasonReq: "Enter an audit reason before saving.", success: "Teacher record saved successfully.", empty: "No teachers found.", loading: "Loading...",
    nameEn: "Display Name (EN)", nameAr: "Display Name (AR)", bioEn: "Bio (EN)", bioAr: "Bio (AR)", languages: "Languages (comma-separated)", pubStatus: "Published?",
    userIdLbl: "User ID (Integer)",
    tableHeaderName: "Name", tableHeaderBio: "Bio", tableHeaderStatus: "Status", modalTitleCreate: "Add New Teacher", modalTitleEdit: "Edit Teacher Record"
  }
} as const;

export function AdminTeachersManager({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [rows, setRows] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [pubFilter, setPubFilter] = useState("");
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
    const q: Record<string, string | undefined> = {};
    if (search.trim()) q.search = search.trim();
    if (pubFilter !== "") q.is_published = pubFilter;
    createMvpClient({ locale }).listAdminResource("teachers", Object.keys(q).length ? q : undefined)
      .then((res) => { if (active) { setRows(res.data); setErr(null); setLoading(false); } })
      .catch((e) => { if (active) { setRows([]); setErr(portalErrorMessage(locale, e)); setLoading(false); } });
    return () => { active = false; };
  }, [locale, search, pubFilter, tick]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) { setErr(c.reasonReq); return; }
    setBusy(true); setErr(null); setOk(null);
    try {
      const cl = createMvpClient({ locale });
      const langsArray = languages.split(",").map((s) => s.trim()).filter(Boolean);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const body: Record<string, any> = {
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

  return <section className="u-portal-stack" aria-labelledby="teachers-mgr-heading">
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
      <h1 id="teachers-mgr-heading" className="u-h1">{c.heading}</h1>
      <Button variant="primary" onClick={() => { setEditingId(null); setUserId(""); setNameEn(""); setNameAr(""); setBioEn(""); setBioAr(""); setLanguages("ar, en"); setIsPublished(true); setReason(""); setModalOpen(true); }}>{c.createBtn}</Button>
    </div>
    <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "flex-end" }}>
      <div style={{ flex: 2, minWidth: 240 }}><TextField label={c.searchLbl} value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <div style={{ flex: 1, minWidth: 160 }}>
        <SelectField label={c.statusLbl} value={pubFilter} onChange={(e) => setPubFilter(e.target.value)}>
          <option value="">{c.all}</option><option value="1">{c.published}</option><option value="0">{c.draft}</option>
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

    <div className="u-admin-tablebox" tabIndex={0} role="region" aria-label={`${c.heading} ${locale === "ar" ? "جدول البيانات" : "data table"}`}>
      {loading ? <p className="u-bs u-muted" style={{ padding: 20 }}>{c.loading}</p> : !rows.length ? <p className="u-bs u-muted" style={{ padding: 20 }}>{c.empty}</p> : (
        <table className="u-admin-table">
          <thead><tr><th>{c.tableHeaderName}</th><th>{c.tableHeaderBio}</th><th>{c.tableHeaderStatus}</th><th>{locale === "ar" ? "الإجراءات" : "Actions"}</th></tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const id = String(r.id ?? i);
              const displayName = String(r.display_name_en ?? r.display_name_ar ?? r.name ?? "—");
              const bioText = String(r.bio_en ?? r.bio_ar ?? r.bio ?? "—");
              const published = Boolean(r.is_published);
              return <tr key={id}>
                <td><strong><bdi>{displayName}</bdi></strong></td>
                <td><bdi>{bioText}</bdi></td>
                <td>{published ? c.published : c.draft}</td>
                <td style={{ textAlign: "end" }}>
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
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      )}
    </div>
  </section>;
}
