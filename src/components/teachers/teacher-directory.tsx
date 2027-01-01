"use client";

import { useState, useEffect, useTransition, useCallback, useRef } from "react";
import Link from "next/link";
import { createTeachersClient, type Teacher } from "@/lib/api/teachers-client";

type TeacherDirectoryProps = {
  initialTeachers: Teacher[];
  locale: "ar" | "en";
};

const copy = {
  ar: {
    title: "معلمو الأكاديمية",
    subtitle: "تصفح نخبة المعلمين المعتمدين والمؤهلين لتدريس القرآن الكريم والعلوم الشرعية.",
    searchPlaceholder: "ابحث بالاسم...",
    languageFilter: "اللغة:",
    allLanguages: "جميع اللغات",
    arabic: "العربية",
    english: "الإنجليزية",
    verified: "معتمد",
    languagesLabel: "اللغات:",
    viewAvailability: "عرض المواعيد والحجز",
    empty: "لم يتم العثور على معلمون مطابقون للبحث.",
    error: "تعذر تحميل قائمة المعلمين. يرجى المحاولة مرة أخرى.",
    retry: "إعادة المحاولة",
    loading: "جاري التحميل...",
    prev: "السابق",
    next: "التالي",
    pageInfo: (cur: number, total: number) => `الصفحة ${cur} من ${total}`,
  },
  en: {
    title: "Academy Teachers",
    subtitle: "Browse our elite verified teachers qualified in Quran recitation and Islamic sciences.",
    searchPlaceholder: "Search by name...",
    languageFilter: "Language:",
    allLanguages: "All Languages",
    arabic: "Arabic",
    english: "English",
    verified: "Verified",
    languagesLabel: "Languages:",
    viewAvailability: "View Availability & Book",
    empty: "No matching teachers found.",
    error: "Could not load teachers list. Please try again.",
    retry: "Retry",
    loading: "Loading...",
    prev: "Previous",
    next: "Next",
    pageInfo: (cur: number, total: number) => `Page ${cur} of ${total}`,
  },
} as const;

export function TeacherDirectory({ initialTeachers, locale }: TeacherDirectoryProps) {
  const c = copy[locale];
  const [teachers, setTeachers] = useState<Teacher[]>(initialTeachers);
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(initialTeachers.length === 0);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const reqGen = useRef(0);

  const fetchTeachers = useCallback(async (qVal: string, langVal: string, pageVal: number) => {
    const gen = ++reqGen.current;
    setLoading(true);
    setError(null);
    try {
      const client = createTeachersClient({ locale });
      const res = await client.listTeachers({
        ...(qVal ? { q: qVal } : {}),
        ...(langVal ? { language: langVal } : {}),
        page: pageVal,
        per_page: 12,
      });
      if (gen !== reqGen.current) return;
      setTeachers(res.data);
      if (res.meta && typeof res.meta.last_page === "number") {
        setLastPage(res.meta.last_page);
      } else if (res.meta && typeof res.meta.total === "number") {
        setLastPage(Math.max(1, Math.ceil(res.meta.total / 12)));
      }
    } catch {
      if (gen !== reqGen.current) return;
      setError(c.error);
    } finally {
      if (gen === reqGen.current) {
        setLoading(false);
      }
    }
  }, [locale, c.error]);

  useEffect(() => {
    const timer = setTimeout(() => {
      startTransition(() => {
        void fetchTeachers(search, language, page);
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [search, language, page, fetchTeachers]);

  return (
    <div className="u-col" style={{ gap: "24px" }}>
      <div className="u-between" style={{ alignItems: "flex-end" }}>
        <div>
          <h1 className="u-h1">{c.title}</h1>
          <p className="u-muted" style={{ marginTop: "6px" }}>{c.subtitle}</p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="u-card" style={{ padding: "16px 20px" }}>
        <div className="u-row" style={{ justifyContent: "space-between" }}>
          <div className="u-row" style={{ flex: 1, minWidth: "260px" }}>
            <input
              type="text"
              aria-label={c.searchPlaceholder}
              placeholder={c.searchPlaceholder}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="u-input"
              style={{
                width: "100%",
                maxWidth: "360px",
                padding: "10px 14px",
                borderRadius: "var(--r-sm)",
                border: "1px solid var(--line)",
                background: "var(--bg-page)",
                color: "var(--tx)",
                fontSize: "15px",
              }}
            />
          </div>
          <div className="u-row">
            <label className="u-lab" htmlFor="language-select">{c.languageFilter}</label>
            <select
              id="language-select"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                setPage(1);
              }}
              style={{
                padding: "8px 12px",
                borderRadius: "var(--r-sm)",
                border: "1px solid var(--line)",
                background: "var(--bg-page)",
                color: "var(--tx)",
                fontSize: "14.5px",
              }}
            >
              <option value="">{c.allLanguages}</option>
              <option value="ar">{c.arabic}</option>
              <option value="en">{c.english}</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="u-card" style={{ background: "var(--err-bg)", color: "var(--err)", padding: "16px" }}>
          <p className="u-b">{error}</p>
          <button className="u-btn sm s" onClick={() => fetchTeachers(search, language, page)} style={{ marginTop: "8px" }}>
            {c.retry}
          </button>
        </div>
      )}

      {loading || isPending ? (
        <div className="u-card" style={{ padding: "40px", textAlign: "center" }}>
          <p className="u-muted">{c.loading}</p>
        </div>
      ) : teachers.length === 0 ? (
        <div className="u-card" style={{ padding: "40px", textAlign: "center" }}>
          <p className="u-muted">{c.empty}</p>
        </div>
      ) : (
        <>
          <div className="u-g3">
            {teachers.map((teacher) => {
              const name = locale === "ar" ? teacher.display_name_ar : teacher.display_name_en;
              const bio = locale === "ar" ? teacher.bio_ar : teacher.bio_en;
              return (
                <div key={teacher.id} className="u-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                  <div className="u-col" style={{ gap: "12px" }}>
                    <div className="u-between">
                      <h2 className="u-h3">{name}</h2>
                      {teacher.is_verified && (
                        <span className="u-chip ok" role="status" aria-label={c.verified}>
                          {c.verified}
                        </span>
                      )}
                    </div>
                    {bio && <p className="u-b" style={{ fontSize: "14.5px", color: "var(--tx2)", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{bio}</p>}
                    {teacher.languages && teacher.languages.length > 0 && (
                      <div className="u-row" style={{ gap: "6px" }}>
                        <span className="u-cap">{c.languagesLabel}</span>
                        {teacher.languages.map((lang) => (
                          <span key={lang} className="u-chip brand">{lang.toUpperCase()}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{ marginTop: "16px", paddingTop: "16px", borderTop: "1px solid var(--line)" }}>
                    <Link href={`/teachers/${teacher.id}`} className="u-btn p sm wide" aria-label={`${c.viewAvailability} - ${name}`}>
                      {c.viewAvailability}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {lastPage > 1 && (
            <div className="u-between" style={{ justifyContent: "center", marginTop: "16px", gap: "12px" }}>
              <button
                className="u-btn sm s"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {c.prev}
              </button>
              <span className="u-b" style={{ fontSize: "14px" }}>{c.pageInfo(page, lastPage)}</span>
              <button
                className="u-btn sm s"
                disabled={page >= lastPage}
                onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              >
                {c.next}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
