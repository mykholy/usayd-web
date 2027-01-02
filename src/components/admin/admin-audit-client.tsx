"use client";
import { useEffect, useState } from "react";
import { Alert, Button, Card, LoadingSkeleton, TextField } from "@/components/ui/primitives";
import { createMvpClient, type AdminRecord } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { portalErrorMessage } from "@/components/portal/portal-mappers";

const copy = {
  ar: {
    title: "سجل التدقيق الإداري",
    sub: "سجل العمليات والتعديلات الإدارية الموثقة مع سبب التدقيق.",
    searchLabel: "بحث في سجل التدقيق",
    search: "بحث في السجل...",
    empty: "لا توجد أحداث تدقيق مسجلة.",
    loading: "جارٍ تحميل سجل التدقيق...",
    reload: "تحديث",
    colId: "المعرّف",
    colAction: "الإجراء",
    colSubject: "العنصر",
    colPurpose: "الغرض / السبب",
  },
  en: {
    title: "Admin Audit Trail",
    sub: "Logged administrative actions and audit reasons.",
    searchLabel: "Search audit trail",
    search: "Search audit logs...",
    empty: "No audit events recorded.",
    loading: "Loading audit trail...",
    reload: "Reload",
    colId: "ID",
    colAction: "Action",
    colSubject: "Subject",
    colPurpose: "Purpose / Reason",
  },
} as const;

export function AdminAuditClient({ locale }: { locale: Locale }) {
  const [rows, setRows] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [tick, setTick] = useState(0);

  const c = copy[locale];

  useEffect(() => {
    let active = true;
    const q: Record<string, string | undefined> = {};
    if (search.trim()) q.search = search.trim();

    createMvpClient({ locale }).listAdminResource("audit-events", Object.keys(q).length ? q : undefined)
      .then((res) => { if (active) { setRows(res.data); setErr(null); setLoading(false); } })
      .catch((e) => { if (active) { setRows([]); setErr(portalErrorMessage(locale, e)); setLoading(false); } });
    return () => { active = false; };
  }, [locale, search, tick]);

  return <div className="u-portal-stack">
    <header className="u-portal-header">
      <h1 className="u-h1">{c.title}</h1>
      <p className="u-bs u-muted">{c.sub}</p>
      <div className="u-portal-actions">
        <Button variant="secondary" onClick={() => { setLoading(true); setTick((k) => k + 1); }}>{c.reload}</Button>
      </div>
    </header>

    <div style={{ maxWidth: 400, marginBottom: "1rem" }}>
      <TextField label={c.searchLabel} placeholder={c.search} value={search} onChange={(e) => { setSearch(e.target.value); setLoading(true); }} />
    </div>

    {err && <Alert tone="err" title={err} icon="!" />}
    <Card className="u-portal-card-wrap">
      {loading ? <LoadingSkeleton label={c.loading} /> : !rows.length ? <p className="u-bs u-muted">{c.empty}</p> : (
        <table className="u-admin-table">
          <thead>
            <tr>
              <th>{c.colId}</th>
              <th>{c.colAction}</th>
              <th>{c.colSubject}</th>
              <th>{c.colPurpose}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const id = String(row.id ?? i);
              const action = String(row.action ?? "-");
              const subject = row.subject_type ? `${String(row.subject_type)}#${String(row.subject_id ?? "")}` : "-";
              const purpose = String(row.purpose ?? row.audit_reason ?? "-");
              return <tr key={id}>
                <td><bdi>#{id}</bdi></td>
                <td><strong><bdi>{action}</bdi></strong></td>
                <td><bdi>{subject}</bdi></td>
                <td><bdi>{purpose}</bdi></td>
              </tr>;
            })}
          </tbody>
        </table>
      )}
    </Card>
  </div>;
}
