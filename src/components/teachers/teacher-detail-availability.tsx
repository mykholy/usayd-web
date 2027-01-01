"use client";

import { useState, useEffect, useTransition, useCallback, useRef } from "react";
import Link from "next/link";
import { createTeachersClient, type AvailableSlot, type Teacher, type TimezoneInfo, TeachersApiError } from "@/lib/api/teachers-client";

type TeacherDetailProps = {
  teacherId: string;
  initialTeacher?: Teacher;
  locale: "ar" | "en";
};

const copy = {
  ar: {
    back: "العودة إلى قائمة المعلمين",
    verified: "معتمد رسميًا",
    languages: "اللغات المدعومة:",
    bio: "نبذة عن المعلم",
    availabilityTitle: "المواعيد المتاحة للحجز",
    timezoneLabel: "المنطقة الزمنية:",
    selectTimezone: "اختر المنطقة الزمنية",
    emptySlots: "لا توجد مواعيد متاحة حاليًا لهذا المعلم في هذه المنطقة الزمنية.",
    bookSlot: "حجز هذا الموعد",
    loading: "جاري تحميل المواعيد...",
    error: "تعذر تحميل المواعيد المتاحة. يرجى المحاولة مرة أخرى.",
    retry: "إعادة المحاولة",
    notFound: "المعلم غير موجود أو غير متاح حاليًا.",
    authRequiredTitle: "تسجيل الدخول مطلوب لعرض المواعيد",
    authRequiredMessage: "يرجى تسجيل الدخول بحساب المتعلم الخاص بك لعرض المواعيد المتاحة وحجز الدروس.",
    loginButton: "تسجيل الدخول",
  },
  en: {
    back: "Back to Teachers Directory",
    verified: "Official Verified",
    languages: "Languages:",
    bio: "Biography",
    availabilityTitle: "Upcoming Available Slots",
    timezoneLabel: "Timezone:",
    selectTimezone: "Select timezone",
    emptySlots: "No upcoming availability slots currently found for this teacher in this timezone.",
    bookSlot: "Book This Slot",
    loading: "Loading availability slots...",
    error: "Could not load available slots. Please try again.",
    retry: "Retry",
    notFound: "Teacher not found or currently unavailable.",
    authRequiredTitle: "Sign in required to view availability",
    authRequiredMessage: "Please sign in with your learner account to view available schedule slots and book lessons.",
    loginButton: "Sign In",
  },
} as const;

export function TeacherDetailAvailability({ teacherId, initialTeacher, locale }: TeacherDetailProps) {
  const c = copy[locale];
  const [teacher, setTeacher] = useState<Teacher | null>(initialTeacher ?? null);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [timezones, setTimezones] = useState<TimezoneInfo[]>([]);
  const [selectedTz, setSelectedTz] = useState<string>("UTC");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [isPending, startTransition] = useTransition();
  const availReqGen = useRef(0);
  const timezonesLoaded = useRef(false);
  const teacherLoaded = useRef(Boolean(initialTeacher));

  useEffect(() => {
    let active = true;
    const client = createTeachersClient({ locale });
    if (!teacherLoaded.current) {
      void client.listTeachers().then((tList) => {
        if (!active) return;
        teacherLoaded.current = true;
        const found = tList.data.find((item) => String(item.id) === String(teacherId));
        if (found) setTeacher(found);
      }).catch(() => {
        if (active) teacherLoaded.current = true;
      });
    }
    if (!timezonesLoaded.current) {
      void client.listTimezones().then((tzList) => {
        if (!active) return;
        timezonesLoaded.current = true;
        setTimezones(tzList);
      }).catch(() => {
        if (active) timezonesLoaded.current = true;
      });
    }
    return () => { active = false; };
  }, [teacherId, locale]);

  const loadData = useCallback(async (tz: string) => {
    const gen = ++availReqGen.current;
    setLoading(true);
    setError(null);
    setAuthRequired(false);
    try {
      const client = createTeachersClient({ locale });
      const sRes = await client.listTeacherAvailability(teacherId, { ...(tz ? { timezone: tz } : {}) });
      if (gen !== availReqGen.current) return;
      setSlots(sRes.data);
    } catch (err) {
      if (gen !== availReqGen.current) return;
      if (err instanceof TeachersApiError && err.status === 401) {
        setAuthRequired(true);
        setSlots([]);
      } else {
        setError(c.error);
      }
    } finally {
      if (gen === availReqGen.current) {
        setLoading(false);
      }
    }
  }, [teacherId, locale, c.error]);

  useEffect(() => {
    startTransition(() => {
      void loadData(selectedTz);
    });
  }, [selectedTz, loadData]);

  if (!loading && !teacher && !error) {
    return (
      <div className="u-card" style={{ padding: "40px", textAlign: "center" }}>
        <p className="u-b">{c.notFound}</p>
        <Link href="/teachers" className="u-btn p sm" style={{ marginTop: "16px" }}>{c.back}</Link>
      </div>
    );
  }

  const name = teacher ? (locale === "ar" ? teacher.display_name_ar : teacher.display_name_en) : `Teacher #${teacherId}`;
  const bio = teacher ? (locale === "ar" ? teacher.bio_ar : teacher.bio_en) : null;

  const defaultTzs = ["UTC", "Africa/Cairo", "Asia/Riyadh", "Asia/Dubai"];
  const allTzs = Array.from(new Set([...defaultTzs, ...timezones.map((tz) => tz.id)]));

  const groupedSlots = slots.reduce<Record<string, AvailableSlot[]>>((acc, slot) => {
    const start = new Date(slot.starts_at);
    const dateStr = start.toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: selectedTz,
    });
    if (!acc[dateStr]) acc[dateStr] = [];
    acc[dateStr].push(slot);
    return acc;
  }, {});

  return (
    <div className="u-col" style={{ gap: "28px" }}>
      <div>
        <Link href="/teachers" className="u-crumb" style={{ marginBottom: "16px", display: "inline-flex" }}>
          ← {c.back}
        </Link>
        {teacher && (
          <div className="u-card" style={{ padding: "32px" }}>
            <div className="u-between" style={{ alignItems: "flex-start" }}>
              <div className="u-col" style={{ gap: "8px" }}>
                <div className="u-row" style={{ gap: "12px" }}>
                  <h1 className="u-h1">{name}</h1>
                  {teacher.is_verified && <span className="u-chip ok">{c.verified}</span>}
                </div>
                {teacher.languages && teacher.languages.length > 0 && (
                  <div className="u-row" style={{ gap: "6px", marginTop: "4px" }}>
                    <span className="u-cap">{c.languages}</span>
                    {teacher.languages.map((l) => (
                      <span key={l} className="u-chip brand">{l.toUpperCase()}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {bio && (
              <div style={{ marginTop: "20px", paddingTop: "20px", borderTop: "1px solid var(--line)" }}>
                <h2 className="u-h2" style={{ marginBottom: "8px", fontSize: "1.25rem" }}>{c.bio}</h2>
                <p className="u-b" style={{ color: "var(--tx2)", whiteSpace: "pre-line" }}>{bio}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Availability Section */}
      <div className="u-card" style={{ padding: "28px" }}>
        <div className="u-between" style={{ marginBottom: "20px" }}>
          <h2 className="u-h2">{c.availabilityTitle}</h2>
          <div className="u-row" style={{ gap: "10px" }}>
            <label className="u-lab" htmlFor="tz-picker">{c.timezoneLabel}</label>
            <select
              id="tz-picker"
              value={selectedTz}
              onChange={(e) => setSelectedTz(e.target.value)}
              style={{
                padding: "8px 12px",
                borderRadius: "var(--r-sm)",
                border: "1px solid var(--line)",
                background: "var(--bg-page)",
                color: "var(--tx)",
                fontSize: "14px",
                maxWidth: "240px",
              }}
            >
              {allTzs.map((tzId) => {
                const tzMeta = timezones.find((t) => t.id === tzId);
                const label = tzMeta
                  ? `${tzMeta.id} (${tzMeta.utc_offset_now}) - ${locale === "ar" ? tzMeta.city_label_ar ?? tzMeta.city_label_en : tzMeta.city_label_en}`
                  : tzId;
                return (
                  <option key={tzId} value={tzId}>
                    {label}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {error && (
          <div className="u-card" style={{ background: "var(--err-bg)", color: "var(--err)", padding: "16px", marginBottom: "16px" }}>
            <p className="u-b">{error}</p>
            <button className="u-btn sm s" onClick={() => loadData(selectedTz)} style={{ marginTop: "8px" }}>
              {c.retry}
            </button>
          </div>
        )}

        {authRequired ? (
          <div className="u-card" style={{ background: "var(--bg-subtle)", padding: "32px", textAlign: "center", gap: "16px" }}>
            <h3 className="u-h3">{c.authRequiredTitle}</h3>
            <p className="u-b" style={{ color: "var(--tx2)", maxWidth: "480px", marginInline: "auto" }}>{c.authRequiredMessage}</p>
            <div>
              <Link href="/login" className="u-btn p">{c.loginButton}</Link>
            </div>
          </div>
        ) : loading || isPending ? (
          <div style={{ padding: "40px", textAlign: "center" }}>
            <p className="u-muted">{c.loading}</p>
          </div>
        ) : slots.length === 0 ? (
          <div style={{ padding: "40px", textAlign: "center" }}>
            <p className="u-muted">{c.emptySlots}</p>
          </div>
        ) : (
          <div className="u-col" style={{ gap: "24px" }}>
            {Object.entries(groupedSlots).map(([dateStr, dateSlots]) => (
              <div key={dateStr} className="u-col" style={{ gap: "12px" }}>
                <h3 className="u-h3" style={{ borderBottom: "1px solid var(--line)", paddingBottom: "6px" }}>{dateStr}</h3>
                <div className="u-g3">
                  {dateSlots.map((slot) => {
                    const start = new Date(slot.starts_at);
                    const end = new Date(slot.ends_at);
                    const timeStr = `${start.toLocaleTimeString(locale === "ar" ? "ar-EG" : "en-US", { hour: "2-digit", minute: "2-digit", timeZone: selectedTz })} - ${end.toLocaleTimeString(locale === "ar" ? "ar-EG" : "en-US", { hour: "2-digit", minute: "2-digit", timeZone: selectedTz })}`;
                    return (
                      <div key={slot.id} className="u-card" style={{ background: "var(--bg-page)", gap: "12px", padding: "18px" }}>
                        <div className="u-col" style={{ gap: "4px" }}>
                          <p className="u-num" style={{ fontSize: "20px" }}>{timeStr}</p>
                          <span className="u-chip ok" style={{ alignSelf: "flex-start", marginTop: "4px" }}>{slot.status}</span>
                        </div>
                        <div style={{ marginTop: "8px", paddingTop: "12px", borderTop: "1px solid var(--line)" }}>
                          <Link
                            href={`/learner/bookings?teacherId=${teacherId}&slotId=${slot.id}&slotStart=${encodeURIComponent(slot.starts_at)}`}
                            className="u-btn a sm wide"
                          >
                            {c.bookSlot}
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
