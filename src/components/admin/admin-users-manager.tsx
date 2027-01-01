"use client";
import { useEffect, useRef, useState } from "react";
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
    searchLabel: "بحث في المستخدمين",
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
    reasonPlaceholder: "مثال: تحديث مراجعة الحساب",
    reasonReq: "أدخل سبب التعديل قبل الحفظ.",
    saved: "تم تحديث المستخدم بنجاح.",
    close: "إغلاق",
    save: "حفظ التعديلات",
    role: "الدور",
    status: "الحالة",
    colId: "المعرّف",
    colNameEmail: "الاسم / البريد",
    colRole: "الدور",
    colStatus: "الحالة",
    colActions: "الإجراءات",
    profileTitle: "ملف المتعلم 360",
    profileLabel: "تفاصيل ملف المتعلم 360",
    fieldName: "الاسم",
    fieldEmail: "البريد الإلكتروني",
    fieldPhone: "الهاتف",
    fieldCountry: "الدولة",
    fieldLocale: "اللغة",
    fieldTimezone: "المنطقة الزمنية",
    fieldRole: "الدور",
    fieldStatus: "الحالة",
  },
  en: {
    title: "Users & Staff Management",
    sub: "User directory, permissions, and Learner 360 profile view.",
    tabUsers: "Users Directory",
    tabRoles: "Roles & Permissions",
    searchLabel: "Search users",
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
    reasonPlaceholder: "e.g. Account review update",
    reasonReq: "Enter an audit reason before saving.",
    saved: "User updated successfully.",
    close: "Close",
    save: "Save Changes",
    role: "Role",
    status: "Status",
    colId: "ID",
    colNameEmail: "Name / Email",
    colRole: "Role",
    colStatus: "Status",
    colActions: "Actions",
    profileTitle: "Learner 360 Profile",
    profileLabel: "Learner 360 Detail",
    fieldName: "Name",
    fieldEmail: "Email",
    fieldPhone: "Phone",
    fieldCountry: "Country",
    fieldLocale: "Locale",
    fieldTimezone: "Timezone",
    fieldRole: "Role",
    fieldStatus: "Status",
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
  const [dialogErr, setDialogErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const editSessionRef = useRef(0);
  const editTriggerRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const cl = createMvpClient({ locale });

    if (subTab === "users") {
      const q: Record<string, string | undefined> = {};
      if (roleFilter) q.role = roleFilter;
      if (statusFilter) q.status = statusFilter;
      if (search.trim()) q.search = search.trim();

      cl.listAdminResource("users", Object.keys(q).length ? q : undefined)
        .then((res) => { if (active) { setRows(res.data); setErr(null); setLoading(false); } })
        .catch((e) => { if (active) { setRows([]); setErr(portalErrorMessage(locale, e)); setLoading(false); } });
    } else {
      cl.getAdminRoles()
        .then((res) => { if (active) { setRoles(res.data); setErr(null); setLoading(false); } })
        .catch((e) => { if (active) { setRoles([]); setErr(portalErrorMessage(locale, e)); setLoading(false); } });
    }

    return () => { active = false; };
  }, [locale, subTab, roleFilter, statusFilter, search, tick]);

  useEffect(() => {
    if (!editingUser) return;
    dialogRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        closeEditor();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editingUser, busy]);

  function switchTab(next: "users" | "roles") {
    if (next === subTab) return;
    setErr(null);
    setLoading(true);
    setSubTab(next);
  }

  function openEditor(user: AdminRecord, role: string, status: string) {
    editSessionRef.current += 1;
    editTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setEditingUser(user);
    setEditRole(role);
    setEditStatus(status);
    setReason("");
    setDialogErr(null);
  }

  function closeEditor() {
    editSessionRef.current += 1;
    setEditingUser(null);
    setReason("");
    setDialogErr(null);
    editTriggerRef.current?.focus();
    editTriggerRef.current = null;
  }

  async function handleSaveUser() {
    if (!editingUser) return;
    const id = String(editingUser.id ?? "");
    if (!id) return;
    if (!reason.trim()) { setDialogErr(c.reasonReq); return; }

    const sessionAtStart = editSessionRef.current;
    setBusy(true); setDialogErr(null); setErr(null); setOk(null);
    try {
      const cl = createMvpClient({ locale });
      const body: Record<string, unknown> = {};
      if (editRole) body.role = editRole;
      if (editStatus) body.status = editStatus;
      await cl.updateAdminUser(id, body, reason);
      setOk(c.saved);
      if (editSessionRef.current === sessionAtStart) {
        closeEditor();
      }
      setLoading(true);
      setTick((k) => k + 1);
    } catch (e) {
      const msg = portalErrorMessage(locale, e);
      if (editSessionRef.current === sessionAtStart) {
        setDialogErr(msg);
      } else {
        setErr(msg);
      }
    } finally {
      setBusy(false);
    }
  }

  const dialogTitleId = "edit-user-dialog-title";

  return <div className="u-portal-stack">
    <header className="u-portal-header">
      <h1 className="u-h1">{c.title}</h1>
      <p className="u-bs u-muted">{c.sub}</p>
      <div className="u-portal-actions" role="tablist" aria-label={c.title}>
        <button
          id="tab-users"
          type="button"
          role="tab"
          aria-selected={subTab === "users"}
          aria-controls="panel-users"
          className={subTab === "users" ? "u-btn p" : "u-btn s"}
          onClick={() => switchTab("users")}
        >
          {c.tabUsers}
        </button>
        <button
          id="tab-roles"
          type="button"
          role="tab"
          aria-selected={subTab === "roles"}
          aria-controls="panel-roles"
          className={subTab === "roles" ? "u-btn p" : "u-btn s"}
          onClick={() => switchTab("roles")}
        >
          {c.tabRoles}
        </button>
      </div>
    </header>

    {err && <Alert tone="err" title={err} icon="!" />}
    {ok && <Alert tone="ok" title={ok} icon="✓" />}

    {subTab === "users" && (
      <div id="panel-users" role="tabpanel" aria-labelledby="tab-users">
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
            <TextField label={c.searchLabel} placeholder={c.search} value={search} onChange={(e) => { setSearch(e.target.value); setLoading(true); }} />
          </div>
        </div>

        <Card className="u-portal-card-wrap">
          {loading ? <p className="u-bs u-muted">{c.loading}</p> : !rows.length ? <p className="u-bs u-muted">{c.empty}</p> : (
            <table className="u-admin-table">
              <thead>
                <tr>
                  <th>{c.colId}</th>
                  <th>{c.colNameEmail}</th>
                  <th>{c.colRole}</th>
                  <th>{c.colStatus}</th>
                  <th>{c.colActions}</th>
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
                        <Button variant="primary" disabled={busy} onClick={() => openEditor(user, role, status)}>{c.editUser}</Button>
                      </div>
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    )}

    {subTab === "roles" && (
      <div id="panel-roles" role="tabpanel" aria-labelledby="tab-roles">
        <Card className="u-portal-card-wrap">
          {loading ? <p className="u-bs u-muted">{c.loading}</p> : !roles.length ? <p className="u-bs u-muted">{c.empty}</p> : (
            <ul className="u-list" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {roles.map((r, i) => (
                <li key={String(r.id ?? i)} className="u-li" style={{ padding: "1rem 0", borderBottom: "1px solid var(--line)" }}>
                  <strong><bdi>{String(r.name ?? r.role ?? `#${i}`)}</bdi></strong>
                  <p className="u-cap u-muted"><bdi>{String(r.description ?? JSON.stringify(r))}</bdi></p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    )}

    {/* Learner 360 Slide-over */}
    {selectedUser && (
      <aside className="u-slide-over" aria-label={c.profileLabel}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <h2 className="u-h2">{c.profileTitle}</h2>
          <Button variant="secondary" onClick={() => setSelectedUser(null)}>{c.close}</Button>
        </div>
        <div className="u-portal-stack">
          <p><strong>{c.fieldName}:</strong> <bdi>{String(selectedUser.name ?? selectedUser.display_name ?? "-")}</bdi></p>
          <p><strong>{c.fieldEmail}:</strong> <bdi>{String(selectedUser.email ?? "-")}</bdi></p>
          <p><strong>{c.fieldPhone}:</strong> <bdi>{String(selectedUser.phone ?? "-")}</bdi></p>
          <p><strong>{c.fieldCountry}:</strong> <bdi>{String(selectedUser.country ?? "-")}</bdi></p>
          <p><strong>{c.fieldLocale}:</strong> <bdi>{String(selectedUser.locale ?? "-")}</bdi></p>
          <p><strong>{c.fieldTimezone}:</strong> <bdi>{String(selectedUser.timezone ?? "-")}</bdi></p>
          <p><strong>{c.fieldRole}:</strong> <bdi>{String(selectedUser.role ?? "-")}</bdi></p>
          <p><strong>{c.fieldStatus}:</strong> <bdi>{String(selectedUser.status ?? "-")}</bdi></p>
        </div>
      </aside>
    )}

    {/* Edit User Modal */}
    {editingUser && (
      <div
        className="u-modal-backdrop"
        style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.6)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={dialogTitleId}
          tabIndex={-1}
          className="u-card"
          style={{ width: "100%", maxWidth: 500, backgroundColor: "var(--bg-raised)", color: "var(--tx)", border: "1px solid var(--line)" }}
        >
          <h2 id={dialogTitleId} className="u-h2" style={{ marginBottom: "1rem" }}>{c.editUser}: #{String(editingUser.id)}</h2>
          <div className="u-portal-stack" style={{ gap: "1rem" }}>
            {dialogErr && <Alert tone="err" title={dialogErr} icon="!" />}
            <SelectField label={c.role} value={editRole} onChange={(e) => setEditRole(e.target.value)}>
              <option value="learner">{c.learner}</option>
              <option value="teacher">{c.teacher}</option>
              <option value="admin">{c.admin}</option>
            </SelectField>
            <SelectField label={c.status} value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
              <option value="active">{c.active}</option>
              <option value="suspended">{c.suspended}</option>
            </SelectField>
            <TextField label={c.reasonLbl} placeholder={c.reasonPlaceholder} value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="u-portal-actions" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
              <Button variant="secondary" disabled={busy} onClick={closeEditor}>{c.close}</Button>
              <Button variant="primary" busy={busy} onClick={() => void handleSaveUser()}>{c.save}</Button>
            </div>
          </div>
        </div>
      </div>
    )}
  </div>;
}
