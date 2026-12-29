"use client";
import { useEffect, useState } from "react";
import { Alert, Button, Card, SelectField, StatusChip, TextField } from "@/components/ui/primitives";
import { createMvpClient, type AdminRecord } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { portalErrorMessage } from "@/components/portal/portal-mappers";

const copy = {
  ar: {
    title: "إدارة المستخدمين والموظفين",
    sub: "دليل المستخدمين، الصلاحيات، وملف المتعلم الشامل (Learner 360).",
    tabUsers: "المستخدمون",
    tabRoles: "الأدوار والصلاحيات",
    search: "بحث بالاسم أو البريد...",
    roleAll: "كل الأدوار",
    learner: "متعلم",
    teacher: "معلم",
    admin: "مدير",
    statusAll: "كل الحالات",
    active: "نشط",
    suspended: "موقوف",
    empty: "لا توجد سجلات مستخدمين.",
    loading: "جارٍ التحميل...",
    view360: "عرض الملف 360",
    editUser: "تعديل المستخدم",
    reasonLbl: "سبب التعديل الإداري (إلزامي)",
    reasonReq: "أدخل سبب التعديل قبل الحفظ.",
    saved: "تم تحديث المستخدم بنجاح.",
    close: "إغلاق",
    save: "حفظ التعديلات",
    role: "الدور",
    status: "الحالة",
  },
  en: {
    title: "Users & Staff Management",
    sub: "User directory, permissions, and Learner 360 profile view.",
    tabUsers: "Users Directory",
    tabRoles: "Roles & Permissions",
    search: "Search name or email...",
    roleAll: "All roles",
    learner: "Learner",
    teacher: "Teacher",
    admin: "Admin",
    statusAll: "All statuses",
    active: "Active",
    suspended: "Suspended",
    empty: "No user records found.",
    loading: "Loading...",
    view360: "Learner 360",
    editUser: "Edit User",
    reasonLbl: "Audit reason (required)",
    reasonReq: "Enter an audit reason before saving.",
    saved: "User updated successfully.",
    close: "Close",
    save: "Save Changes",
    role: "Role",
    status: "Status",
  },
} as const;

export function AdminUsersManager({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [subTab, setSubTab] = useState<"users" | "roles">("users");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [rows, setRows] = useState<AdminRecord[]>([]);
  const [roles, setRoles] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<AdminRecord | null>(null);
  const [editingUser, setEditingUser] = useState<AdminRecord | null>(null);
  const [editRole, setEditRole] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    const cl = createMvpClient({ locale });

    if (subTab === "users") {
      const q: Record<string, string | undefined> = {};
      if (roleFilter) q.role = roleFilter;
      if (statusFilter) q.status = statusFilter;
      if (search.trim()) q.search = search.trim();

      cl.listAdminResource("users", Object.keys(q).length ? q : undefined)
        .then((res) => { if (active) { setRows(res.data); setLoading(false); } })
        .catch((e) => { if (active) { setRows([]); setErr(portalErrorMessage(locale, e)); setLoading(false); } });
    } else {
      cl.getAdminRoles()
        .then((res) => { if (active) { setRoles(res.data); setLoading(false); } })
        .catch((e) => { if (active) { setRoles([]); setErr(portalErrorMessage(locale, e)); setLoading(false); } });
    }

    return () => { active = false; };
  }, [locale, subTab, roleFilter, statusFilter, search, tick]);

  async function handleSaveUser() {
    if (!editingUser) return;
    const id = String(editingUser.id ?? "");
    if (!id) return;
    if (!reason.trim()) { setErr(c.reasonReq); return; }

    setBusy(true); setErr(null); setOk(null);
    try {
      const cl = createMvpClient({ locale });
      const body: Record<string, unknown> = {};
      if (editRole) body.role = editRole;
      if (editStatus) body.status = editStatus;
      await cl.updateAdminUser(id, body, reason);
      setOk(c.saved);
      setEditingUser(null);
      setReason("");
      setLoading(true);
      setTick((k) => k + 1);
    } catch (e) {
      setErr(portalErrorMessage(locale, e));
    } finally {
      setBusy(false);
    }
  }

  return <div className="u-portal-stack">
    <header className="u-portal-header">
      <h1 className="u-h1">{c.title}</h1>
      <p className="u-bs u-muted">{c.sub}</p>
      <div className="u-portal-actions" role="tablist">
        <Button variant={subTab === "users" ? "primary" : "secondary"} onClick={() => { setLoading(true); setSubTab("users"); }}>{c.tabUsers}</Button>
        <Button variant={subTab === "roles" ? "primary" : "secondary"} onClick={() => { setLoading(true); setSubTab("roles"); }}>{c.tabRoles}</Button>
      </div>
    </header>

    {err && <Alert tone="err" title={err} icon="!" />}
    {ok && <Alert tone="ok" title={ok} icon="✓" />}

    {subTab === "users" && (
      <>
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "flex-end", marginBottom: "1rem" }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <SelectField label={c.role} value={roleFilter} onChange={(e) => { setLoading(true); setRoleFilter(e.target.value); }}>
              <option value="">{c.roleAll}</option>
              <option value="learner">{c.learner}</option>
              <option value="teacher">{c.teacher}</option>
              <option value="admin">{c.admin}</option>
            </SelectField>
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <SelectField label={c.status} value={statusFilter} onChange={(e) => { setLoading(true); setStatusFilter(e.target.value); }}>
              <option value="">{c.statusAll}</option>
              <option value="active">{c.active}</option>
              <option value="suspended">{c.suspended}</option>
            </SelectField>
          </div>
          <div style={{ flex: 2, minWidth: 250 }}>
            <TextField label="" placeholder={c.search} value={search} onChange={(e) => { setSearch(e.target.value); setLoading(true); }} />
          </div>
        </div>

        <Card className="u-portal-card-wrap">
          {loading ? <p className="u-bs u-muted">{c.loading}</p> : !rows.length ? <p className="u-bs u-muted">{c.empty}</p> : (
            <table className="u-admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name / Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((user, i) => {
                  const id = String(user.id ?? i);
                  const name = String(user.name ?? user.display_name ?? `#${id}`);
                  const email = String(user.email ?? "");
                  const role = String(user.role ?? "learner");
                  const status = String(user.status ?? "active");
                  return <tr key={id}>
                    <td><bdi>#{id}</bdi></td>
                    <td><strong><bdi>{name}</bdi></strong><br /><span className="u-cap u-muted"><bdi>{email}</bdi></span></td>
                    <td><StatusChip tone="info" icon="●">{role}</StatusChip></td>
                    <td><StatusChip tone={status === "active" ? "ok" : "warn"} icon={status === "active" ? "●" : "○"}>{status}</StatusChip></td>
                    <td>
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <Button variant="secondary" onClick={() => setSelectedUser(user)}>{c.view360}</Button>
                        <Button variant="primary" onClick={() => { setEditingUser(user); setEditRole(role); setEditStatus(status); }}>{c.editUser}</Button>
                      </div>
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          )}
        </Card>
      </>
    )}

    {subTab === "roles" && (
      <Card className="u-portal-card-wrap">
        {loading ? <p className="u-bs u-muted">{c.loading}</p> : !roles.length ? <p className="u-bs u-muted">{c.empty}</p> : (
          <ul className="u-list" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {roles.map((r, i) => (
              <li key={String(r.id ?? i)} className="u-li" style={{ padding: "1rem 0", borderBottom: "1px solid var(--border-color, #334155)" }}>
                <strong><bdi>{String(r.name ?? r.role ?? `#${i}`)}</bdi></strong>
                <p className="u-cap u-muted"><bdi>{String(r.description ?? JSON.stringify(r))}</bdi></p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    )}

    {/* Learner 360 Slide-over */}
    {selectedUser && (
      <aside className="u-slide-over" aria-label="Learner 360 Detail">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <h2 className="u-h2">Learner 360 Profile</h2>
          <Button variant="secondary" onClick={() => setSelectedUser(null)}>{c.close}</Button>
        </div>
        <div className="u-portal-stack">
          <p><strong>Name:</strong> {String(selectedUser.name ?? selectedUser.display_name ?? "-")}</p>
          <p><strong>Email:</strong> {String(selectedUser.email ?? "-")}</p>
          <p><strong>Phone:</strong> {String(selectedUser.phone ?? "-")}</p>
          <p><strong>Country:</strong> {String(selectedUser.country ?? "-")}</p>
          <p><strong>Locale:</strong> {String(selectedUser.locale ?? "-")}</p>
          <p><strong>Timezone:</strong> {String(selectedUser.timezone ?? "-")}</p>
          <p><strong>Role:</strong> {String(selectedUser.role ?? "-")}</p>
          <p><strong>Status:</strong> {String(selectedUser.status ?? "-")}</p>
        </div>
      </aside>
    )}

    {/* Edit User Modal */}
    {editingUser && (
      <div className="u-modal-backdrop" style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.7)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}>
        <Card style={{ width: "100%", maxWidth: 500, backgroundColor: "var(--bg-card, #1e293b)" }}>
          <h2 className="u-h2" style={{ marginBottom: "1rem" }}>{c.editUser}: #{String(editingUser.id)}</h2>
          <div className="u-portal-stack" style={{ gap: "1rem" }}>
            <SelectField label={c.role} value={editRole} onChange={(e) => setEditRole(e.target.value)}>
              <option value="learner">{c.learner}</option>
              <option value="teacher">{c.teacher}</option>
              <option value="admin">{c.admin}</option>
            </SelectField>
            <SelectField label={c.status} value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
              <option value="active">{c.active}</option>
              <option value="suspended">{c.suspended}</option>
            </SelectField>
            <TextField label={c.reasonLbl} placeholder="e.g. Account review update" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="u-portal-actions" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
              <Button variant="secondary" onClick={() => setEditingUser(null)}>{c.close}</Button>
              <Button variant="primary" busy={busy} onClick={() => void handleSaveUser()}>{c.save}</Button>
            </div>
          </div>
        </Card>
      </div>
    )}
  </div>;
}
