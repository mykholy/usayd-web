"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card } from "@/components/ui/primitives";
import { readCsrfCookie } from "@/lib/api/browser-session";
import type { Locale } from "@/lib/preferences/display";

const copy = {
  ar: {
    title: "إعداد حسابك الشخصي",
    sub: "اختر لغتك المفضلة والمنطقة الزمنية المناسبة لبدء رحلتك في أكاديمية أُسَيْد.",
    localeLabel: "لغة العرض المفضلة",
    timezoneLabel: "المنطقة الزمنية",
    submit: "حفظ المتابعة إلى لوحة التحكم",
    loading: "جاري التحميل...",
    success: "تم حفظ التفضيلات بنجاح. جاري التحويل...",
  },
  en: {
    title: "Complete Your Profile Setup",
    sub: "Choose your preferred display language and timezone to begin your Usayd Academy journey.",
    localeLabel: "Preferred Language",
    timezoneLabel: "Timezone",
    submit: "Save & Continue to Dashboard",
    loading: "Loading setup...",
    success: "Preferences saved successfully. Redirecting...",
  },
} as const;

type TimezoneInfo = { id: string; city_label_ar?: string; city_label_en: string; utc_offset_now: string };

export function OnboardingFlow({ initialLocale }: { initialLocale: Locale }) {
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [timezones, setTimezones] = useState<TimezoneInfo[]>([]);
  const [timezoneId, setTimezoneId] = useState("Africa/Cairo");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const c = copy[locale];

  useEffect(() => {
    let active = true;
    void fetch("/api/v1/public/timezones", { headers: { Accept: "application/json" } })
      .then(async (r) => {
        if (!r.ok) throw new Error("Failed to load timezones");
        const json = await r.json();
        const data = json?.data ?? json;
        if (active && Array.isArray(data)) {
          setTimezones(data);
          if (data[0]?.id) setTimezoneId(data[0].id);
        }
      })
      .catch(() => {
        if (active) {
          setTimezones([
            { id: "Africa/Cairo", city_label_en: "Cairo", utc_offset_now: "+02:00" },
            { id: "Asia/Riyadh", city_label_en: "Riyadh", utc_offset_now: "+03:00" },
          ]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      let csrf = "";
      try { csrf = readCsrfCookie(document.cookie); } catch {}
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Accept-Language": locale,
        "Idempotency-Key": `usayd-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      };
      if (csrf) headers["X-XSRF-TOKEN"] = csrf;

      const res = await fetch("/api/v1/me/preferences", {
        method: "PATCH",
        headers,
        credentials: "include",
        body: JSON.stringify({ locale, timezone_id: timezoneId }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.message || `Failed to update preferences (${res.status})`);
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/learner");
      }, 1000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save preferences");
      setSaving(false);
    }
  }

  if (loading) return <div className="u-portal-stack" style={{ padding: "3rem", textAlign: "center" }}><p className="u-muted">{c.loading}</p></div>;

  return (
    <Card style={{ maxWidth: "560px", margin: "2rem auto", padding: "2rem" }}>
      <header style={{ marginBottom: "1.5rem" }}>
        <h1 className="u-h1">{c.title}</h1>
        <p className="u-bs u-muted">{c.sub}</p>
      </header>

      {error && <div style={{ marginBottom: "1rem" }}><Alert tone="err" title={error} icon="!"><span></span></Alert></div>}
      {success && <div style={{ marginBottom: "1rem" }}><Alert tone="ok" title={c.success} icon="✓"><span></span></Alert></div>}

      <form onSubmit={handleSubmit} className="u-portal-stack" style={{ gap: "1.5rem" }}>
        <div>
          <label className="u-label" htmlFor="locale-select">{c.localeLabel}</label>
          <select
            id="locale-select"
            className="u-select"
            value={locale}
            onChange={(e) => setLocale(e.target.value as Locale)}
            aria-label={c.localeLabel}
          >
            <option value="ar">العربية (Arabic)</option>
            <option value="en">English</option>
          </select>
        </div>

        <div>
          <label className="u-label" htmlFor="timezone-select">{c.timezoneLabel}</label>
          <select
            id="timezone-select"
            className="u-select"
            value={timezoneId}
            onChange={(e) => setTimezoneId(e.target.value)}
            aria-label={c.timezoneLabel}
          >
            {timezones.map((tz) => (
              <option key={tz.id} value={tz.id}>
                {locale === "ar" ? (tz.city_label_ar ?? tz.city_label_en) : tz.city_label_en} ({tz.utc_offset_now})
              </option>
            ))}
          </select>
        </div>

        <Button type="submit" variant="primary" style={{ width: "100%" }} disabled={saving || success}>
          {saving ? "..." : c.submit}
        </Button>
      </form>
    </Card>
  );
}
