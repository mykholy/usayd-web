// Typed MVP API client for Wave 2 /api/v1/* endpoints.
// Cookie credentials, X-XSRF-TOKEN on mutations, Idempotency-Key, RFC 7807 mapping, no retries or mocks.
import type { Locale } from "../preferences/display";
import { readCsrfCookie } from "./browser-session";
import { mapFormProblem, type FormProblem } from "../forms/problem-errors";

export type Market = { code: string; name: string; name_ar: string; name_en: string; currency_code: string; default_timezone: string; waitlist_only: boolean };
export type PricingPlan = { code: string; market_code: string; program_slug: string; name: string; currency_code: string; unit_amount_minor: number; fraction_digits: number; lessons_per_month: number; billing_period: string };
export type Program = { id: string; slug: string; title: string; summary: string; level: string; audience: string; duration_minutes: number };
export type ProgramDetail = Program & { description: string; pricing_plans: PricingPlan[] };
export type AvailableSlot = { id: string; teacher_id: string; program_id: string; starts_at: string; ends_at: string; status: string };
export type Booking = { id: string; learner_id: string; teacher_id: string; slot_id: string; program_id: string; subscription_id: string | null; starts_at: string; ends_at: string; status: string; meeting_url: string | null };
export type LiveKitJoinInfo = { url: string; room: string; token: string; role: string; recording_enabled: boolean };
export type LessonJoin = { booking_id: string; can_join: boolean; window_status: string; starts_at: string; ends_at: string; meeting_url: string | null; livekit?: LiveKitJoinInfo };
export type LessonAttendance = { id: string; booking_id: string; status: "present" | "absent" | "late"; notes: string | null; marked_at: string | null };
export type LessonReport = { id: string; booking_id: string; status: string; summary: string; strengths: string | null; next_steps: string | null; homework: string | null; attendance_status: string; published_at: string | null };
export type Subscription = { id: string; plan_code: string; status: string; credits_remaining: number; currency_code: string; current_period_start: string; current_period_end: string };
export type SubscriptionMutation = { id: string; status: string; credits_remaining: number; current_period_end: string | null; refund_requested: boolean };
export type CheckoutQuote = { plan_code: string; market_code: string; currency_code: string; fraction_digits: number; subtotal_minor: number; discount_minor: number; tax_minor: number; total_minor: number; checkout_enabled: false; expires_at: string };
export type SandboxCheckout = { transaction_id: string; provider: string; status: string; plan_code: string; market_code: string; amount_minor: number; currency_code: string };
export type AppNotification = { id: string; type: string; title_ar: string; title_en: string; body_ar: string; body_en: string; read_at: string | null; created_at: string | null };
export type RegionalPreferences = { locale: string; country_code: string | null; timezone_id: string };
export type BulkReadResult = { marked_count: number; unread_count: number };
export type FeatureFlag = { key: string; enabled: boolean; description: string; updated_at: string };
export type QueueMetrics = Record<string, unknown>;
export type AdminRecord = Record<string, unknown>;
export type ListResponse<T> = { data: T[]; meta?: Record<string, unknown> };
export type CreateBookingInput = { slot_id: string; program_id?: string; subscription_id?: string };
export type CreateAvailabilityInput = { starts_at: string; ends_at: string; program_id?: number };
export type SaveAttendanceInput = { status: "present" | "absent" | "late"; notes?: string };
export type SaveLessonReportInput = { status: "draft" | "published"; summary: string; strengths?: string; next_steps?: string; homework?: string; attendance_status: string };
export type CreateCheckoutQuoteInput = { plan_code: string; market_code?: string };
export type UpdateFeatureFlagInput = { enabled: boolean; reason: string };

type Dict = Record<string, unknown>;
export class MvpApiError extends Error {
  constructor(
    public readonly kind: "http" | "network" | "timeout" | "contract" | "csrf" | "validation",
    message: string, public readonly status?: number, public readonly code?: string, public readonly problem?: FormProblem<string>,
  ) { super(message); this.name = "MvpApiError"; }
}

const rec = (v: unknown): v is Dict => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === "string";
const bool = (v: unknown): v is boolean => typeof v === "boolean";
const int = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);
const frac = (v: unknown): v is number => int(v) && v >= 0 && v <= 4;
const idOf = (v: unknown): string | null => str(v) && v.trim() ? v : int(v) ? String(v) : null;
const nstr = (v: unknown): string | null | false => v == null ? null : str(v) ? v : false;

// Tiny declarative schema validator: field spec = [key, typeCode] -> single source of truth.
type Rule = "s" | "b" | "i" | "i0" | "f" | "id" | "id?" | "s?" | "false";
const spec = (raw: string): Record<string, Rule> => Object.fromEntries(raw.split(" ").map((p) => p.split(":") as [string, Rule]));
const okType: Record<Rule, (v: unknown) => unknown> = {
  s: (x) => str(x) ? x : undefined, b: (x) => bool(x) ? x : undefined, i: (x) => int(x) ? x : undefined,
  i0: (x) => int(x) && x >= 0 ? x : undefined, f: (x) => frac(x) ? x : undefined, id: (x) => idOf(x) ?? undefined,
  "id?": (x) => x == null ? null : idOf(x) ?? undefined, "s?": (x) => { const r = nstr(x); return r === false ? undefined : r; },
  false: (x) => x === false ? false : undefined,
};
function check<T>(v: unknown, s: Record<string, Rule>): T | null {
  if (!rec(v)) return null; const out: Dict = {};
  for (const [k, t] of Object.entries(s)) { const r = okType[t](v[k]); if (r === undefined) return null; out[k] = r; }
  return out as T;
}

const S_MK = spec("code:s name:s name_ar:s name_en:s currency_code:s default_timezone:s waitlist_only:b");
const S_PL = spec("code:s market_code:s program_slug:s name:s currency_code:s unit_amount_minor:i fraction_digits:f lessons_per_month:i billing_period:s");
const S_PG = spec("id:id slug:s title:s summary:s level:s audience:s duration_minutes:i");
const S_SL = spec("id:id teacher_id:id program_id:id starts_at:s ends_at:s status:s");
const S_BK = spec("id:id learner_id:id teacher_id:id slot_id:id program_id:id subscription_id:id? starts_at:s ends_at:s status:s meeting_url:s?");
const S_JN = spec("booking_id:id can_join:b window_status:s starts_at:s ends_at:s meeting_url:s?");
const S_RP = spec("id:id booking_id:id status:s summary:s strengths:s? next_steps:s? homework:s? attendance_status:s published_at:s?");
const S_SB = spec("id:id plan_code:s status:s credits_remaining:i0 currency_code:s current_period_start:s current_period_end:s");
const S_QT = spec("plan_code:s market_code:s currency_code:s fraction_digits:f subtotal_minor:i discount_minor:i tax_minor:i total_minor:i checkout_enabled:false expires_at:s");
const S_FL = spec("key:s enabled:b description:s updated_at:s");
const S_ATT = spec("id:id booking_id:id status:s notes:s? marked_at:s?");
const S_LK = spec("url:s room:s token:s role:s recording_enabled:b");
const S_NT = spec("id:id type:s title_ar:s title_en:s body_ar:s body_en:s read_at:s? created_at:s?");
const S_PF = spec("locale:s country_code:s? timezone_id:s");
const S_BR = spec("marked_count:i0 unread_count:i0");
const S_SC = spec("transaction_id:id provider:s status:s plan_code:s market_code:s amount_minor:i currency_code:s");
const S_SM = spec("id:id status:s credits_remaining:i0 current_period_end:s? refund_requested:b");
const parseJoin = (v: unknown): LessonJoin | null => {
  const b = check<LessonJoin>(v, S_JN);
  if (!b || !rec(v)) return null;
  if (v.livekit === undefined) return b;
  const lk = check<LiveKitJoinInfo>(v.livekit, S_LK);
  return lk ? { ...b, livekit: lk } : null;
};
const parseAtt = (v: unknown): LessonAttendance | null => {
  const a = check<LessonAttendance>(v, S_ATT);
  return a && (a.status === "present" || a.status === "absent" || a.status === "late") ? a : null;
};

const parsePd = (v: unknown): ProgramDetail | null => {
  const b = check<Program>(v, S_PG);
  if (!b || !rec(v) || !str(v.description) || !Array.isArray(v.pricing_plans)) return null;
  const pricing_plans = v.pricing_plans.map((p) => check<PricingPlan>(p, S_PL));
  return pricing_plans.every((p): p is PricingPlan => !!p) ? { ...b, description: v.description, pricing_plans } : null;
};
const parseFl = (v: unknown): FeatureFlag | null => { const f = check<FeatureFlag>(v, S_FL); return f && f.key.trim() ? f : null; };
const parseList = <T>(p: unknown, fn: (v: unknown) => T | null): ListResponse<T> | null => {
  if (!rec(p) || !Array.isArray(p.data)) return null;
  const data = p.data.map(fn);
  return data.every((x): x is T => x !== null) ? (rec(p.meta) ? { data, meta: p.meta } : { data }) : null;
};

export function minorUnitsToDecimal(minor: number, fd: number): string {
  if (!int(minor) || minor < 0 || !frac(fd)) throw new RangeError("Invalid minor units");
  if (!fd) return String(minor);
  const scale = BigInt(10) ** BigInt(fd), a = BigInt(minor);
  return `${a / scale}.${String(a % scale).padStart(fd, "0")}`;
}
export function normalizeUtcIso(v: string): string | null {
  const d = new Date(v);
  return Number.isFinite(d.getTime()) && /(?:Z|[+-]00:00)$/.test(v.trim()) ? d.toISOString().slice(0, 19) + "Z" : null;
}
export function safeHttpsUrl(v: string | null | undefined): string | null {
  if (!v) return null;
  try { const u = new URL(v); return u.protocol === "https:" ? u.href : null; } catch { return null; }
}
export function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return `usayd-${crypto.randomUUID()}`;
  throw new Error("Secure random UUID unavailable");
}
const assertKey = (k: string) => { if (typeof k !== "string" || !/^[!-~]{8,128}$/.test(k)) throw new Error("Invalid idempotency key"); };
const seg = (v: string) => { if (!str(v) || !v.trim() || v.length > 128 || /[\\/\s\u0000-\u001f]/.test(v) || v === "." || v === "..") throw new Error("Invalid path segment"); return encodeURIComponent(v); };

function resolveBase(input?: string) {
  const raw = input ?? (typeof process !== "undefined" ? process.env.NEXT_PUBLIC_API_BASE_URL : undefined) ?? (typeof window !== "undefined" ? window.location.origin : "");
  const u = new URL(raw), loop = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  if ((u.protocol !== "https:" && !(u.protocol === "http:" && loop)) || u.username || u.password || u.search || u.hash) throw new Error("Invalid API base URL");
  return { base: u.origin + (u.pathname === "/" ? "" : u.pathname.replace(/\/+$/, "")), same: typeof window !== "undefined" && u.origin === window.location.origin };
}
const msg = {
  ar: { csrf: "تعذر التحقق من رمز الحماية.", net: "تعذر الاتصال بالخادم.", to: "انتهت مهلة الطلب.", bad: "استجابة غير متوقعة.", rsn: "أدخل سبب التعديل." },
  en: { csrf: "Security token verification failed.", net: "Could not reach the server.", to: "Request timed out.", bad: "Unexpected response.", rsn: "Enter a reason before saving." },
} as const;

export type MvpClientOptions = { locale: Locale; baseUrl?: string; fetcher?: typeof fetch; timeoutMs?: number; getCsrfToken?: () => string };
export function createMvpClient(opts: MvpClientOptions) {
  const { locale } = opts, { base, same } = resolveBase(opts.baseUrl), fetcher = opts.fetcher ?? fetch, to = opts.timeoutMs ?? 10000;
  if (!int(to) || to < 1 || to > 30000) throw new Error("Invalid timeout");
  const csrf = opts.getCsrfToken ?? (() => { if (typeof document === "undefined") throw new MvpApiError("csrf", msg[locale].csrf, 419); return readCsrfCookie(document.cookie); });

  async function req<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, parse: (p: unknown) => T | null, o?: { body?: Dict; key?: string; fields?: readonly string[]; headers?: Record<string, string> }): Promise<T> {
    const h: Record<string, string> = { Accept: "application/json", "Accept-Language": locale, ...o?.headers };
    if (method !== "GET") { try { h["X-XSRF-TOKEN"] = csrf(); } catch { throw new MvpApiError("csrf", msg[locale].csrf, 419); } h["Content-Type"] = "application/json"; }
    if (o?.key !== undefined) { assertKey(o.key); h["Idempotency-Key"] = o.key; }
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), to);
    try {
      const r = await fetcher(base + path, { method, headers: h, ...(o?.body ? { body: JSON.stringify(o.body) } : {}), credentials: "include", mode: same ? "same-origin" : "cors", cache: "no-store", redirect: "error", signal: ac.signal });
      const ct = r.headers.get("content-type"), media = ct?.split(";")[0].trim().toLowerCase() ?? "";
      if (!r.ok) {
        const raw: unknown = media === "application/problem+json" || media === "application/json" ? await r.json().catch(() => null) : null;
        const prob = mapFormProblem(r.status, ct, raw, o?.fields ?? [], locale);
        const code = rec(raw) && str(raw.code) && /^[A-Z][A-Z0-9_]{0,79}$/.test(raw.code) ? raw.code : undefined;
        throw new MvpApiError(r.status === 419 ? "csrf" : "http", r.status === 419 ? msg[locale].csrf : prob.message, r.status, code, prob);
      }
      if (media !== "application/json") throw new MvpApiError("contract", msg[locale].bad, r.status);
      const parsed = parse(await r.json().catch(() => { throw new MvpApiError("contract", msg[locale].bad, r.status); }));
      if (parsed === null) throw new MvpApiError("contract", msg[locale].bad, r.status);
      return parsed;
    } catch (e) { if (e instanceof MvpApiError) throw e; throw new MvpApiError(ac.signal.aborted ? "timeout" : "network", ac.signal.aborted ? msg[locale].to : msg[locale].net); }
    finally { clearTimeout(tm); }
  }
  const one = <T>(fn: (v: unknown) => T | null) => (p: unknown) => rec(p) ? fn(p.data) : null;
  const many = <T>(fn: (v: unknown) => T | null) => (p: unknown) => parseList(p, fn);
  const qs = (p?: Record<string, string | undefined>) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries(p ?? {})) if (v) u.set(k, v); return u.size ? `?${u}` : ""; };
  const adminMut = (method: "POST" | "PUT", path: string, body: Dict, reason: string) => {
    const clean = reason.trim(); if (!clean) throw new MvpApiError("validation", msg[locale].rsn, 422);
    return req(method, path, one((v) => rec(v) ? (v as AdminRecord) : null), { body, headers: { "X-Audit-Reason": clean } });
  };

  return {
    listMarkets: () => req("GET", "/api/v1/public/markets", many((v) => check<Market>(v, S_MK))),
    listPricing: (q?: { market_code?: string; program_slug?: string }) => req("GET", `/api/v1/public/pricing${qs(q)}`, many((v) => check<PricingPlan>(v, S_PL))),
    listPrograms: () => req("GET", "/api/v1/programs", many((v) => check<Program>(v, S_PG))),
    getProgram: (slug: string) => req("GET", `/api/v1/programs/${seg(slug)}`, one(parsePd)),
    listAvailableSlots: (q?: { program_id?: string; teacher_id?: string; from?: string; to?: string }) => req("GET", `/api/v1/booking/available-slots${qs(q)}`, many((v) => check<AvailableSlot>(v, S_SL))),
    listBookings: () => req("GET", "/api/v1/bookings", many((v) => check<Booking>(v, S_BK))),
    createBooking: (inB: CreateBookingInput, key: string) => { assertKey(key); return req("POST", "/api/v1/bookings", one((v) => check<Booking>(v, S_BK)), { body: { slot_id: inB.slot_id, ...(inB.program_id ? { program_id: inB.program_id } : {}), ...(inB.subscription_id ? { subscription_id: inB.subscription_id } : {}) }, key, fields: ["slot_id", "program_id", "subscription_id"] }); },
    cancelBooking: (id: string, key: string, reason?: string) => { assertKey(key); return req("POST", `/api/v1/bookings/${seg(id)}/cancel`, one((v) => check<Booking>(v, S_BK)), { body: reason ? { reason } : {}, key }); },
    rescheduleBooking: (id: string, slotId: number, key: string, reason?: string) => { assertKey(key); return req("POST", `/api/v1/bookings/${seg(id)}/reschedule`, one((v) => check<Booking>(v, S_BK)), { body: { slot_id: slotId, ...(reason ? { reason } : {}) }, key, fields: ["slot_id"] }); },
    listTeacherAvailability: (q?: { from?: string; to?: string }) => req("GET", `/api/v1/teacher/availability${qs(q)}`, many((v) => check<AvailableSlot>(v, S_SL))),
    createTeacherAvailability: (inA: CreateAvailabilityInput, key: string) => { assertKey(key); return req("POST", "/api/v1/teacher/availability", one((v) => check<AvailableSlot>(v, S_SL)), { body: inA, key, fields: ["starts_at", "ends_at", "program_id"] }); },
    deleteTeacherAvailability: (slotId: string) => req("DELETE", `/api/v1/teacher/availability/${seg(slotId)}`, one((v) => rec(v) ? v : null)),
    joinLesson: (id: string) => req("POST", `/api/v1/lessons/${seg(id)}/join`, one(parseJoin), { body: {} }),
    getLessonAttendance: (id: string) => req("GET", `/api/v1/lessons/${seg(id)}/attendance`, one(parseAtt)),
    recordLessonAttendance: (id: string, i: SaveAttendanceInput, key: string) => { assertKey(key); return req("POST", `/api/v1/lessons/${seg(id)}/attendance`, one(parseAtt), { body: i, key, fields: ["status", "notes"] }); },
    getLessonReport: (id: string) => req("GET", `/api/v1/lessons/${seg(id)}/report`, one((v) => check<LessonReport>(v, S_RP))),
    saveLessonReport: (id: string, i: SaveLessonReportInput, key: string) => { assertKey(key); return req("POST", `/api/v1/lessons/${seg(id)}/report`, one((v) => check<LessonReport>(v, S_RP)), { body: { status: i.status, summary: i.summary, strengths: i.strengths ?? "", next_steps: i.next_steps ?? "", homework: i.homework ?? "", attendance_status: i.attendance_status }, key, fields: ["status", "summary", "strengths", "next_steps", "homework", "attendance_status"] }); },
    listSubscriptions: () => req("GET", "/api/v1/subscriptions", many((v) => check<Subscription>(v, S_SB))),
    createCheckoutQuote: (i: CreateCheckoutQuoteInput, key: string) => { assertKey(key); return req("POST", "/api/v1/me/checkout-quotes", one((v) => check<CheckoutQuote>(v, S_QT)), { body: { plan_code: i.plan_code, ...(i.market_code ? { market_code: i.market_code } : {}) }, key, fields: ["plan_code", "market_code"] }); },
    createSandboxCheckout: (i: CreateCheckoutQuoteInput, key: string) => { assertKey(key); return req("POST", "/api/v1/me/checkout", one((v) => check<SandboxCheckout>(v, S_SC)), { body: { plan_code: i.plan_code, ...(i.market_code ? { market_code: i.market_code } : {}), provider: "sandbox" }, key }); },
    renewSubscription: (id: string, key: string) => { assertKey(key); return req("POST", `/api/v1/subscriptions/${seg(id)}/renew`, one((v) => check<SubscriptionMutation>(v, S_SM)), { body: {}, key }); },
    cancelSubscription: (id: string, key: string, reason?: string) => { assertKey(key); return req("POST", `/api/v1/subscriptions/${seg(id)}/cancel`, one((v) => check<SubscriptionMutation>(v, S_SM)), { body: reason ? { reason } : {}, key }); },
    requestSubscriptionRefund: (id: string, key: string, reason?: string) => { assertKey(key); return req("POST", `/api/v1/subscriptions/${seg(id)}/refund-request`, one((v) => check<SubscriptionMutation>(v, S_SM)), { body: reason ? { reason } : {}, key }); },
    listNotifications: () => req("GET", "/api/v1/me/notifications", many((v) => check<AppNotification>(v, S_NT))),
    markNotificationRead: (id: string) => req("POST", `/api/v1/me/notifications/${seg(id)}/read`, one((v) => check<AppNotification>(v, S_NT)), { body: {} }),
    markAllNotificationsRead: (ids?: number[]) => req("POST", "/api/v1/me/notifications/read", one((v) => check<BulkReadResult>(v, S_BR)), { body: ids?.length ? { ids } : {} }),
    getPreferences: () => req("GET", "/api/v1/me/preferences", one((v) => check<RegionalPreferences>(v, S_PF))),
    listAdminResource: (res: "users" | "programs" | "pricing-plans" | "teachers" | "bookings" | "subscriptions" | "payments" | "reports" | "audit-events", q?: Record<string, string | undefined>) => req("GET", `/api/v1/admin/${res}${qs(q)}`, many((v) => rec(v) ? (v as AdminRecord) : null)),
    createAdminProgram: (body: Dict, reason: string) => adminMut("POST", "/api/v1/admin/programs", body, reason),
    updateAdminProgram: (id: string, body: Dict, reason: string) => adminMut("PUT", `/api/v1/admin/programs/${seg(id)}`, body, reason),
    createAdminPricingPlan: (body: Dict, reason: string) => adminMut("POST", "/api/v1/admin/pricing-plans", body, reason),
    updateAdminPricingPlan: (id: string, body: Dict, reason: string) => adminMut("PUT", `/api/v1/admin/pricing-plans/${seg(id)}`, body, reason),
    createAdminTeacher: (body: Dict, reason: string) => adminMut("POST", "/api/v1/admin/teachers", body, reason),
    updateAdminTeacher: (id: string, body: Dict, reason: string) => adminMut("PUT", `/api/v1/admin/teachers/${seg(id)}`, body, reason),
    listFeatureFlags: () => req("GET", "/api/v1/admin/feature-flags", many(parseFl)),
    updateFeatureFlag: (fk: string, i: UpdateFeatureFlagInput) => { const reason = i.reason.trim(); if (!reason) throw new MvpApiError("validation", msg[locale].rsn, 422); return req("PUT", `/api/v1/admin/feature-flags/${seg(fk)}`, one(parseFl), { body: { enabled: i.enabled, reason }, fields: ["enabled", "reason"] }); },
    getQueueMetrics: () => req("GET", "/api/v1/queue/metrics", (p) => rec(p) ? p : null),
  };
}
