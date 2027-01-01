// Self-contained student extras client for Profile, Timezones, Preferences, Payments, Receipts, Credit History, and Learning Plans.
import type { Locale } from "../preferences/display";
import { readCsrfCookie } from "./browser-session";
import { MvpApiError, type MvpClientOptions } from "./mvp-client";
import { mapFormProblem } from "../forms/problem-errors";

export type UserProfile = {
  id: string | number;
  name: string;
  email: string;
  locale: Locale;
  timezone: string;
  roles: string[];
  verification_status: string;
};

export type TimezoneInfo = {
  id: string;
  city_label_ar?: string;
  city_label_en: string;
  utc_offset_now: string;
};

export type PaymentTransaction = {
  id: string | number;
  user_id: string | number;
  subscription_id?: string | number | null;
  amount_minor: number;
  currency_code: string;
  status: string;
  provider: string;
  refund_status?: string | null;
  created_at?: string;
};

export type PaymentReceipt = {
  receipt_number: string;
  payment_id: number;
  subscription_id?: number | null;
  total_minor: number;
  subtotal_minor: number;
  discount_minor: number;
  tax_minor: number;
  currency_code: string;
  paid_at: string;
  is_sandbox: boolean;
};

export type CreditEvent = {
  id: number;
  action: string;
  subject_type: string;
  subject_id: string;
  reason?: string;
  occurred_at?: string;
};

export type CreditHistoryResponse = {
  subscription_id: number;
  status: string;
  credits_remaining: number;
  events: CreditEvent[];
};

export type LearningPlan = {
  id: number;
  user_id: number;
  teacher_id?: number | null;
  title: string;
  status: "active" | "completed" | "draft";
  curriculum_level?: string | null;
  goals?: string;
  notes?: string;
  revision?: number;
  created_at?: string;
  updated_at?: string;
};

type Dict = Record<string, unknown>;

function resolveBase(input?: string) {
  const raw = input ?? (typeof process !== "undefined" ? process.env.NEXT_PUBLIC_API_BASE_URL : undefined) ?? (typeof window !== "undefined" ? window.location.origin : "");
  const u = new URL(raw), loop = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  if ((u.protocol !== "https:" && !(u.protocol === "http:" && loop)) || u.username || u.password || u.search || u.hash) throw new Error("Invalid API base URL");
  return { base: u.origin + (u.pathname === "/" ? "" : u.pathname.replace(/\/+$/, "")), same: typeof window !== "undefined" && u.origin === window.location.origin };
}

const msg = {
  ar: { csrf: "تعذر التحقق من رمز الحماية.", net: "تعذر الاتصال بالخادم.", to: "انتهت مهلة الطلب.", bad: "استجابة غير متوقعة." },
  en: { csrf: "Security token verification failed.", net: "Could not reach the server.", to: "Request timed out.", bad: "Unexpected response." },
} as const;

export function createStudentExtrasClient(opts: MvpClientOptions) {
  const { locale } = opts, { base, same } = resolveBase(opts.baseUrl), fetcher = opts.fetcher ?? fetch, to = opts.timeoutMs ?? 10000;
  const csrf = opts.getCsrfToken ?? (() => { if (typeof document === "undefined") throw new MvpApiError("csrf", msg[locale].csrf, 419); return readCsrfCookie(document.cookie); });

  async function req<T>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, parse: (p: unknown) => T | null, o?: { body?: Dict; key?: string; fields?: readonly string[] }): Promise<T> {
    const h: Record<string, string> = { Accept: "application/json", "Accept-Language": locale };
    if (method !== "GET") { try { h["X-XSRF-TOKEN"] = csrf(); } catch { throw new MvpApiError("csrf", msg[locale].csrf, 419); } h["Content-Type"] = "application/json"; }
    if (o?.key !== undefined) { h["Idempotency-Key"] = o.key; }
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), to);
    try {
      const r = await fetcher(base + path, { method, headers: h, ...(o?.body ? { body: JSON.stringify(o.body) } : {}), credentials: "include", mode: same ? "same-origin" : "cors", cache: "no-store", redirect: "error", signal: ac.signal });
      const ct = r.headers.get("content-type"), media = ct?.split(";")[0].trim().toLowerCase() ?? "";
      if (!r.ok) {
        const raw: unknown = media === "application/problem+json" || media === "application/json" ? await r.json().catch(() => null) : null;
        const prob = mapFormProblem(r.status, ct, raw, o?.fields ?? [], locale);
        const code = raw && typeof raw === "object" && "code" in raw && typeof (raw as Dict).code === "string" ? ((raw as Dict).code as string) : undefined;
        throw new MvpApiError(r.status === 419 ? "csrf" : "http", r.status === 419 ? msg[locale].csrf : prob.message, r.status, code, prob);
      }
      if (media !== "application/json") throw new MvpApiError("contract", msg[locale].bad, r.status);
      const json = await r.json().catch(() => { throw new MvpApiError("contract", msg[locale].bad, r.status); });
      const data = json && typeof json === "object" && "data" in json ? (json as Dict).data : json;
      const parsed = parse(data);
      if (parsed === null) throw new MvpApiError("contract", msg[locale].bad, r.status);
      return parsed;
    } catch (e) { if (e instanceof MvpApiError) throw e; throw new MvpApiError(ac.signal.aborted ? "timeout" : "network", ac.signal.aborted ? msg[locale].to : msg[locale].net); }
    finally { clearTimeout(tm); }
  }

  return {
    getMyProfile: () => req("GET", "/api/v1/me", (v) => (v && typeof v === "object" ? (v as UserProfile) : null)),
    listTimezones: (q?: { search?: string; country?: string }) => {
      const p = new URLSearchParams();
      if (q?.search) p.set("search", q.search);
      if (q?.country) p.set("country", q.country);
      const qs = p.size ? `?${p}` : "";
      return req("GET", `/api/v1/public/timezones${qs}`, (v) => (Array.isArray(v) ? (v as TimezoneInfo[]) : null));
    },
    updateMyPreferences: (body: { locale?: Locale; timezone_id?: string }, key: string) => {
      return req("PATCH", "/api/v1/me/preferences", (v) => (v && typeof v === "object" ? (v as { locale: Locale; country_code?: string; timezone_id: string }) : null), { body, key, fields: ["locale", "timezone_id"] });
    },
    listMyPayments: (q?: { status?: string }) => {
      const p = new URLSearchParams();
      if (q?.status) p.set("status", q.status);
      const qs = p.size ? `?${p}` : "";
      return req("GET", `/api/v1/me/payments${qs}`, (v) => (Array.isArray(v) ? (v as PaymentTransaction[]) : null));
    },
    getPaymentDetail: (paymentId: string) => req("GET", `/api/v1/payments/${paymentId}`, (v) => (v && typeof v === "object" ? (v as PaymentTransaction) : null)),
    getPaymentReceipt: (paymentId: string) => req("GET", `/api/v1/payments/${paymentId}/receipt`, (v) => (v && typeof v === "object" ? (v as PaymentReceipt) : null)),
    getCreditHistory: (subscriptionId: string | number) => req("GET", `/api/v1/subscriptions/${subscriptionId}/credit-history`, (v) => (v && typeof v === "object" ? (v as CreditHistoryResponse) : null)),
    listLearningPlans: () => req("GET", "/api/v1/learning-plans", (v) => (Array.isArray(v) ? (v as LearningPlan[]) : null)),
    getLearningPlan: (planId: string | number) => req("GET", `/api/v1/learning-plans/${planId}`, (v) => (v && typeof v === "object" ? (v as LearningPlan) : null)),
    getLessonDetail: (lessonId: string | number) => req("GET", `/api/v1/lessons/${encodeURIComponent(String(lessonId))}`, (v) => (v && typeof v === "object" ? (v as { id: number; booking_id: number; teacher_id: number; learner_id: number; status: string; starts_at: string; ends_at: string; meeting_url: string | null; can_join: boolean; window_status: string; recording_enabled: boolean; provider_status: string; attendance_state: string; attendance: { status: "present" | "absent" | "late" | "excused"; marked_at: string | null } | null; report: { id: number; status: string; revision: number; published_at: string | null } | null }) : null)),
    updateLearningPlan: (planId: string | number, body: { title?: string; status?: string; curriculum_level?: string; goals?: string; notes?: string; expected_revision?: number }, key: string) => {
      return req("PUT", `/api/v1/learning-plans/${planId}`, (v) => (v && typeof v === "object" ? (v as LearningPlan) : null), { body, key, fields: ["title", "status", "curriculum_level", "goals", "notes", "expected_revision"] });
    },
    listSubscriptions: () => req("GET", "/api/v1/subscriptions", (v) => (Array.isArray(v) ? (v as import("./mvp-client").Subscription[]) : null)),
  };
}
