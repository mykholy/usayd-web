import type { Locale } from "@/lib/preferences/display";
import { MvpApiError, minorUnitsToDecimal, normalizeUtcIso, type Booking, type CheckoutQuote, type LessonJoin, type LessonReport, type PricingPlan, type Subscription } from "@/lib/api/mvp-client";
import type { LearnerReportState } from "@/components/journey/learner-report";
import type { LessonDetailState } from "@/components/journey/lesson-detail-panel";
import type { SubscriptionSummaryState } from "@/components/journey/subscription-summary";

export type PortalFailureKind = "unauthenticated" | "forbidden" | "notFound" | "conflict" | "offline" | "error";
export const classifyPortalError = (e: unknown): PortalFailureKind =>
  !(e instanceof MvpApiError) ? "error" : e.kind === "network" || e.kind === "timeout" ? "offline" : e.status === 401 || e.kind === "csrf" ? "unauthenticated" : e.status === 403 ? "forbidden" : e.status === 404 ? "notFound" : e.status === 409 ? "conflict" : "error";
export const toPanelKind = (k: PortalFailureKind): "denied" | "offline" | "error" => k === "unauthenticated" || k === "forbidden" ? "denied" : k === "offline" ? "offline" : "error";
export const portalErrorMessage = (l: Locale, e: unknown) => ({
  ar: { unauthenticated: "يجب تسجيل الدخول.", forbidden: "لا تملك صلاحية.", notFound: "غير متاح.", conflict: "لم يعد الموعد متاحًا. حدّث القائمة.", offline: "تعذر الاتصال بالخادم.", error: "تعذر إكمال الطلب." },
  en: { unauthenticated: "Sign in to access this page.", forbidden: "You do not have permission.", notFound: "Resource not found.", conflict: "This slot is no longer available. Refresh.", offline: "Could not reach the server.", error: "Request could not be completed." },
} as const)[l][classifyPortalError(e)];

export const mapBookingStatus = (s: string): "upcoming" | "completed" | "cancelled" =>
  ["completed", "done", "finished"].includes(s.toLowerCase()) ? "completed" : ["cancelled", "canceled", "no_show"].includes(s.toLowerCase()) ? "cancelled" : "upcoming";

const SUB_ST = new Set(["pending_payment", "active", "renewal_due", "suspended", "refund_pending", "partially_refunded", "refunded", "expired", "cancelled"]);
export function mapSubscriptionState(locale: Locale, sub: Subscription | null, plans: readonly PricingPlan[] = []): SubscriptionSummaryState {
  if (!sub) return { kind: "empty" };
  const plan = plans.find((p) => p.code === sub.plan_code);
  const status = (SUB_ST.has(sub.status) ? sub.status : "pending_payment") as Extract<SubscriptionSummaryState, { kind: "ready" }>["summary"]["status"];
  return { kind: "ready", summary: { planName: plan?.name || `${sub.plan_code} (${locale === "ar" ? "خطة" : "Plan"})`, status, creditsRemaining: sub.credits_remaining, creditsTotal: Math.max(plan?.lessons_per_month ?? 0, sub.credits_remaining) } };
}
export function mapQuoteForReview(q: CheckoutQuote, locale: Locale, planName?: string) {
  const expiresAtUtc = normalizeUtcIso(q.expires_at);
  return expiresAtUtc ? { plan: planName || q.plan_code, merchant: locale === "ar" ? "الدفع غير مفعّل حاليًا" : "Checkout disabled pending approval", currency: q.currency_code, original: minorUnitsToDecimal(q.subtotal_minor, q.fraction_digits), discount: minorUnitsToDecimal(q.discount_minor, q.fraction_digits), tax: minorUnitsToDecimal(q.tax_minor, q.fraction_digits), total: minorUnitsToDecimal(q.total_minor, q.fraction_digits), expiresAtUtc, status: Date.parse(expiresAtUtc) <= Date.now() ? ("expired" as const) : ("valid" as const) } : null;
}
export function mapLessonDetailState(b: Booking, j: LessonJoin | null, l: Locale, tz: string): LessonDetailState {
  const a = normalizeUtcIso(b.starts_at), z = normalizeUtcIso(b.ends_at), s = mapBookingStatus(b.status);
  return a && z ? { kind: "ready", lesson: { title: l === "ar" ? `حصة #${b.id}` : `Lesson #${b.id}`, teacherName: l === "ar" ? `المعلم (${b.teacher_id})` : `Teacher (${b.teacher_id})`, startsAtUtc: a, endsAtUtc: z, learnerTimezone: tz, teacherTimezone: "UTC", joinState: j?.can_join ? "available" : s === "completed" ? "ended" : s === "cancelled" ? "closed" : "opens_later" } } : { kind: "error" };
}
export const mapLearnerReportState = (r: LessonReport | null, l: Locale): LearnerReportState => !r || r.status !== "published" ? { kind: "awaiting" } : {
  kind: "published",
  report: {
    teacherNote: r.summary,
    coverage: [...(r.strengths?.trim() ? [{ id: "strengths", label: r.strengths.trim(), rating: l === "ar" ? "نقاط القوة" : "Strengths" }] : []), ...(r.next_steps?.trim() ? [{ id: "next_steps", label: r.next_steps.trim(), rating: l === "ar" ? "الخطوات القادمة" : "Next steps" }] : [])],
    homework: r.homework?.trim() ? [{ id: "hw-1", label: r.homework.trim() }] : [],
  },
};
