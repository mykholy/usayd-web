"use client";
import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, StatusChip } from "@/components/ui/primitives";
import { createMvpClient, type AppNotification } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { portalErrorMessage } from "./portal-mappers";

const copy = {
  ar: {
    title: "الإشعارات",
    sub: "تنبيهات الحصص والتقارير والتحديثات الخاصة بحسابك.",
    loading: "جارٍ تحميل الإشعارات...",
    empty: "لا توجد إشعارات حالياً.",
    markRead: "تحديد كمقروء",
    markAll: "تحديد الكل كمقروء",
    read: "مقروء",
    unread: "جديد",
    reload: "تحديث",
    markedOk: "تم تحديث حالة الإشعارات.",
  },
  en: {
    title: "Notifications",
    sub: "Lesson reminders, reports, and updates for your account.",
    loading: "Loading notifications...",
    empty: "No notifications yet.",
    markRead: "Mark as read",
    markAll: "Mark all as read",
    read: "Read",
    unread: "Unread",
    reload: "Refresh",
    markedOk: "Notifications updated.",
  },
} as const;

export function LearnerNotifications({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [fb, setFb] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => {
    setItems(null);
    setErr(null);
    setFb(null);
    setTick((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    void createMvpClient({ locale }).listNotifications().then(
      (res) => { if (active) { setErr(null); setItems(res.data); } },
      (e) => { if (active) { setItems([]); setErr(portalErrorMessage(locale, e)); } },
    );
    return () => { active = false; };
  }, [locale, tick]);

  async function onMarkRead(id: string) {
    setBusyId(id);
    setErr(null);
    setFb(null);
    try {
      const updated = await createMvpClient({ locale }).markNotificationRead(id);
      setItems((prev) => prev ? prev.map((n) => n.id === id ? updated : n) : prev);
      setFb(c.markedOk);
    } catch (e) {
      setErr(portalErrorMessage(locale, e));
    } finally {
      setBusyId(null);
    }
  }

  async function onMarkAll() {
    setBusyId("all");
    setErr(null);
    setFb(null);
    try {
      const unreadIds = (items ?? []).filter((n) => !n.read_at).map((n) => Number(n.id)).filter((n) => Number.isInteger(n) && n > 0);
      await createMvpClient({ locale }).markAllNotificationsRead(unreadIds.length ? unreadIds : undefined);
      setFb(c.markedOk);
      setTick((k) => k + 1);
    } catch (e) {
      setErr(portalErrorMessage(locale, e));
    } finally {
      setBusyId(null);
    }
  }

  const hasUnread = Boolean(items?.some((n) => !n.read_at));

  return (
    <div className="u-portal-stack">
      <header className="u-portal-header">
        <h1 className="u-h1">{c.title}</h1>
        <p className="u-bs u-muted">{c.sub}</p>
      </header>
      {err && <Alert tone="err" title={err} icon="!" />}
      {fb && <Alert tone="ok" title={fb} icon="✓" />}
      <div className="u-portal-actions">
        {hasUnread && (
          <Button type="button" variant="primary" busy={busyId === "all"} onClick={() => void onMarkAll()}>
            {c.markAll}
          </Button>
        )}
        <Button type="button" variant="secondary" disabled={busyId !== null} onClick={reload}>
          {c.reload}
        </Button>
      </div>
      {items === null && <p role="status" className="u-bs u-muted">{c.loading}</p>}
      {items !== null && !err && items.length === 0 && (
        <Card className="u-portal-card-wrap"><p className="u-bs u-muted">{c.empty}</p></Card>
      )}
      {items && items.length > 0 && (
        <ul className="u-list" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "12px" }}>
          {items.map((n) => (
            <li key={n.id}>
              <Card className="u-portal-card-wrap">
                <div className="u-between">
                  <div className="u-col" style={{ gap: "4px" }}>
                    <div className="u-row" style={{ gap: "8px" }}>
                      <strong>{locale === "ar" ? n.title_ar : n.title_en}</strong>
                      <StatusChip tone={n.read_at ? "info" : "warn"} icon="●">
                        {n.read_at ? c.read : c.unread}
                      </StatusChip>
                    </div>
                    {(locale === "ar" ? n.body_ar : n.body_en) && (
                      <p className="u-bs u-muted">{locale === "ar" ? n.body_ar : n.body_en}</p>
                    )}
                    {n.created_at && <p className="u-cap u-muted"><bdi>{n.created_at}</bdi></p>}
                  </div>
                  {!n.read_at && (
                    <Button type="button" variant="secondary" busy={busyId === n.id} onClick={() => void onMarkRead(n.id)}>
                      {c.markRead}
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
