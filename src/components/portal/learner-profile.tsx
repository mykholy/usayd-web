"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Card, SelectField } from "@/components/ui/primitives";
import { createIdempotencyKey } from "@/lib/api/mvp-client";
import { createStudentExtrasClient, type TimezoneInfo, type UserProfile } from "@/lib/api/student-extras-client";
import type { Locale } from "@/lib/preferences/display";
import { classifyPortalError, portalErrorMessage, toPanelKind } from "./portal-mappers";

const copy = {
  ar: {
    title: "الملف الشخصي وتفضيلات الحساب",
    sub: "إدارة بياناتك الشخصية، المنطقة الزمنية واللغة.",
    name: "الاسم الكامل",
    email: "البريد الإلكتروني",
    status: "حالة التحقق",
    roles: "الأدوار",
    locale: "لغة العرض المفضلة",
    timezone: "المنطقة الزمنية (IANA)",
    save: "حفظ التفضيلات",
    ok: "تم تحديث التفضيلات بنجاح.",
    loading: "جاري التحميل...",
    reload: "تحديث",
  },
  en: {
    title: "Profile & Account Preferences",
    sub: "Manage your personal details, timezone, and language preferences.",
    name: "Full Name",
    email: "Email Address",
    status: "Verification Status",
    roles: "Roles",
    locale: "Display Locale",
    timezone: "Timezone (IANA)",
    save: "Save Preferences",
    ok: "Preferences updated successfully.",
    loading: "Loading profile...",
    reload: "Reload",
  },
} as const;

export function LearnerProfile({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [timezones, setTimezones] = useState<TimezoneInfo[]>([]);
  const [selectedLocale, setSelectedLocale] = useState<Locale>(locale);
  const [selectedTimezone, setSelectedTimezone] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fb, setFb] = useState<{ tone: "ok" | "warn" | "err"; message: string } | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => { setLoading(true); setErr(null); setTick((k) => k + 1); }, []);

  useEffect(() => {
    let active = true;
    const cl = createStudentExtrasClient({ locale });
    void Promise.allSettled([cl.getMyProfile(), cl.listTimezones()]).then(([pr, tr]) => {
      if (!active) return;
      if (pr.status === "fulfilled" && pr.value) {
        setProfile(pr.value);
        setSelectedLocale(pr.value.locale);
        setSelectedTimezone(pr.value.timezone);
      } else {
        setErr(portalErrorMessage(locale, pr.status === "rejected" ? pr.reason : "Failed to load profile"));
      }
      if (tr.status === "fulfilled" && tr.value) {
        setTimezones(tr.value);
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [locale, tick]);

  async function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setFb(null);
    try {
      const cl = createStudentExtrasClient({ locale });
      await cl.updateMyPreferences({ locale: selectedLocale, timezone_id: selectedTimezone }, createIdempotencyKey());
      setFb({ tone: "ok", message: c.ok });
    } catch (e2) {
      setFb({ tone: "err", message: portalErrorMessage(locale, e2) });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="u-portal-stack"><p className="u-muted">{c.loading}</p></div>;
  }

  return (
    <div className="u-portal-stack">
      <header className="u-portal-header">
        <h1 className="u-h1">{c.title}</h1>
        <p className="u-bs u-muted">{c.sub}</p>
      </header>
      {err && <Alert tone="err" title={err} icon="!" />}
      {fb && <Alert tone={fb.tone} title={fb.message} icon={fb.tone === "ok" ? "✓" : "!"} />}
      
      <div className="u-split">
        <Card className="u-portal-card-wrap">
          <div className="u-portal-stack" style={{ gap: "1rem" }}>
            <div>
              <label className="u-label">{c.name}</label>
              <p className="u-bs" style={{ fontWeight: 600 }}>{profile?.name ?? "—"}</p>
            </div>
            <div>
              <label className="u-label">{c.email}</label>
              <p className="u-bs">{profile?.email ?? "—"}</p>
            </div>
            <div>
              <label className="u-label">{c.status}</label>
              <p className="u-bs">{profile?.verification_status ?? "verified"}</p>
            </div>
            <div>
              <label className="u-label">{c.roles}</label>
              <p className="u-bs">{profile?.roles?.join(", ") ?? "learner"}</p>
            </div>
          </div>
        </Card>

        <Card className="u-portal-card-wrap">
          <form className="u-portal-quote-form" onSubmit={(e) => void onSave(e)}>
            <SelectField label={c.locale} value={selectedLocale} onChange={(e) => setSelectedLocale(e.target.value as Locale)}>
              <option value="ar">العربية (Arabic)</option>
              <option value="en">English</option>
            </SelectField>

            <SelectField label={c.timezone} value={selectedTimezone} onChange={(e) => setSelectedTimezone(e.target.value)} disabled={!timezones.length}>
              {!selectedTimezone && <option value="">— Select timezone —</option>}
              {timezones.map((tz) => (
                <option key={tz.id} value={tz.id}>
                  {tz.id} ({tz.utc_offset_now}) — {locale === "ar" ? (tz.city_label_ar ?? tz.city_label_en) : tz.city_label_en}
                </option>
              ))}
            </SelectField>

            <div className="u-portal-actions">
              <Button type="submit" variant="primary" busy={busy}>{c.save}</Button>
              <Button type="button" variant="secondary" onClick={reload}>{c.reload}</Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
