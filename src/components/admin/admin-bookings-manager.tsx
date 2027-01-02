"use client";
import { useEffect, useState } from "react";
import { Alert, TextField, SelectField } from "@/components/ui/primitives";
import { createMvpClient, type AdminRecord } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { portalErrorMessage } from "@/components/portal/portal-mappers";
import "@/styles/admin-modules.css";

const copy = {
  ar: {
    heading: "إدارة الحجوزات والدروس المباشرة", searchLbl: "بحث في الحجوزات", statusLbl: "الحالة", all: "الكل",
    confirmed: "مؤكد", cancelled: "ملغي", completed: "مكتمل", loading: "جارٍ التحميل...", empty: "لا توجد حجوزات.",
    thId: "معرف الحجز", thParties: "المتعلم / المعلم", thStatus: "الحالة", thStarts: "وقت البداية",
    learner: "المتعلم", teacher: "المعلم"
  },
  en: {
    heading: "Bookings & Live Lessons Operations", searchLbl: "Search bookings", statusLbl: "Status", all: "All",
    confirmed: "Confirmed", cancelled: "Cancelled", completed: "Completed", loading: "Loading...", empty: "No bookings found.",
    thId: "Booking ID", thParties: "Learner / Teacher", thStatus: "Status", thStarts: "Starts At",
    learner: "Learner", teacher: "Teacher"
  }
} as const;

export function AdminBookingsManager({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [rows, setRows] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    let active = true;
    const q: Record<string, string | undefined> = {};
    if (search.trim()) q.search = search.trim();
    if (status) q.status = status;
    createMvpClient({ locale }).listAdminResource("bookings", Object.keys(q).length ? q : undefined)
      .then((res) => { if (active) { setRows(res.data); setErr(null); setLoading(false); } })
      .catch((e) => { if (active) { setRows([]); setErr(portalErrorMessage(locale, e)); setLoading(false); } });
    return () => { active = false; };
  }, [locale, search, status]);

  return <section className="u-portal-stack" aria-labelledby="bookings-mgr-heading">
    <h1 id="bookings-mgr-heading" className="u-h1">{c.heading}</h1>
    <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "flex-end" }}>
      <div style={{ flex: 2, minWidth: 240 }}><TextField label={c.searchLbl} value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <div style={{ flex: 1, minWidth: 160 }}>
        <SelectField label={c.statusLbl} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{c.all}</option><option value="confirmed">{c.confirmed}</option><option value="cancelled">{c.cancelled}</option><option value="completed">{c.completed}</option>
        </SelectField>
      </div>
    </div>
    {err && <Alert tone="err" title={err} icon="!" />}
    <div className="u-admin-tablebox" tabIndex={0} role="region" aria-label={`${c.heading} ${locale === "ar" ? "جدول البيانات" : "data table"}`}>
      {loading ? <p className="u-bs u-muted" style={{ padding: 20 }}>{c.loading}</p> : !rows.length ? <p className="u-bs u-muted" style={{ padding: 20 }}>{c.empty}</p> : (
        <table className="u-admin-table">
          <thead><tr><th>{c.thId}</th><th>{c.thParties}</th><th>{c.thStatus}</th><th>{c.thStarts}</th></tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const id = String(r.id ?? i);
              return <tr key={id}>
                <td><strong><bdi>#{id}</bdi></strong></td>
                <td><bdi>{c.learner} #{String(r.learner_id ?? "—")} · {c.teacher} #{String(r.teacher_id ?? "—")}</bdi></td>
                <td>{String(r.status ?? "—")}</td>
                <td><bdi>{String(r.starts_at ?? "—")}</bdi></td>
              </tr>;
            })}
          </tbody>
        </table>
      )}
    </div>
  </section>;
}
