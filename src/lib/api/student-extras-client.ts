// Client functions and types for student extras (Profile, Timezones, Preferences, Payments, Receipts, Credit History, Learning Plans)
import type { Locale } from "../preferences/display";
import { createMvpClient, type MvpClientOptions, type ListResponse } from "./mvp-client";

export type UserProfile = {
  id: string;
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
  id: string;
  user_id: string;
  subscription_id?: string | null;
  amount_minor: number;
  currency_code: string;
  status: string;
  provider: string;
  refund_status?: string | null;
  created_at?: string;
};

export type PaymentReceipt = {
  receipt_number: string;
  transaction_id: string;
  amount_minor: number;
  currency_code: string;
  paid_at: string;
  items: Array<{ description: string; amount_minor: number }>;
  is_sandbox: boolean;
};

export type CreditHistoryEntry = {
  id: string;
  subscription_id: string;
  change_amount: number;
  balance_after: number;
  reason: string;
  created_at: string;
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

export function createStudentExtrasClient(opts: MvpClientOptions) {
  const baseClient = createMvpClient(opts);
  return {
    ...baseClient,
    getMyProfile: () => baseClient["req"]("GET", "/api/v1/me", (v) => (v && typeof v === "object" ? (v as UserProfile) : null)),
    listTimezones: (q?: { search?: string; country?: string }) => {
      const p = new URLSearchParams();
      if (q?.search) p.set("search", q.search);
      if (q?.country) p.set("country", q.country);
      const qs = p.size ? `?${p}` : "";
      return baseClient["req"]("GET", `/api/v1/public/timezones${qs}`, (v) => (Array.isArray(v) ? (v as TimezoneInfo[]) : null));
    },
    updateMyPreferences: (body: { locale?: Locale; timezone_id?: string }, key: string) => {
      return baseClient["req"]("PATCH", "/api/v1/me/preferences", (v) => (v && typeof v === "object" ? (v as { locale: Locale; country_code?: string; timezone_id: string }) : null), { body, key, fields: ["locale", "timezone_id"] });
    },
    listMyPayments: (q?: { status?: string }) => {
      const p = new URLSearchParams();
      if (q?.status) p.set("status", q.status);
      const qs = p.size ? `?${p}` : "";
      return baseClient["req"]("GET", `/api/v1/me/payments${qs}`, (v) => (Array.isArray(v) ? (v as PaymentTransaction[]) : null));
    },
    getPaymentDetail: (paymentId: string) => baseClient["req"]("GET", `/api/v1/payments/${paymentId}`, (v) => (v && typeof v === "object" ? (v as PaymentTransaction) : null)),
    getPaymentReceipt: (paymentId: string) => baseClient["req"]("GET", `/api/v1/payments/${paymentId}/receipt`, (v) => (v && typeof v === "object" ? (v as PaymentReceipt) : null)),
    getCreditHistory: (subscriptionId: string) => baseClient["req"]("GET", `/api/v1/subscriptions/${subscriptionId}/credit-history`, (v) => (Array.isArray(v) ? (v as CreditHistoryEntry[]) : null)),
    getLearningPlan: (planId: string | number) => baseClient["req"]("GET", `/api/v1/learning-plans/${planId}`, (v) => (v && typeof v === "object" ? (v as LearningPlan) : null)),
    updateLearningPlan: (planId: string | number, body: { title?: string; status?: string; curriculum_level?: string; goals?: string; notes?: string; expected_revision?: number }, key: string) => {
      return baseClient["req"]("PUT", `/api/v1/learning-plans/${planId}`, (v) => (v && typeof v === "object" ? (v as LearningPlan) : null), { body, key, fields: ["title", "status", "curriculum_level", "goals", "notes", "expected_revision"] });
    },
  };
}
