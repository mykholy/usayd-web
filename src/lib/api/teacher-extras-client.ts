import { createIdempotencyKey } from "./mvp-client";
import type { Locale } from "../preferences/display";

export type BulkAvailabilityInput = {
  slots: { starts_at: string; ends_at: string; program_id?: number }[];
};

export type LearningPlanOverrideInput = {
  reason?: string;
  purpose?: string;
};

export type LessonDetail = {
  id: number | string;
  booking_id: number | string;
  program_id: number | string;
  teacher_id: number | string;
  learner_id: number | string;
  starts_at: string;
  ends_at: string;
  status: string;
  can_join: boolean;
  window_status: string;
  recording_enabled: boolean;
  provider_status: string;
  attendance_state: string;
  attendance?: { status?: string; notes?: string } | null;
  report?: { summary?: string; strengths?: string; next_steps?: string; homework?: string; status?: string; revision?: number } | null;
  teacher?: { id: number | string; name?: string } | null;
  learner?: { id: number | string; name?: string } | null;
  participants?: unknown[];
};

export type LearningPlanItem = {
  id: number | string;
  learner_id: number | string;
  teacher_id?: number | string | null;
  status: string;
  purpose?: string | null;
  created_at?: string;
  updated_at?: string;
};

export async function updateMyAvailability(input: BulkAvailabilityInput, locale: Locale) {
  const res = await fetch("/api/v1/teachers/me/availability", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "X-Locale": locale,
      "Idempotency-Key": createIdempotencyKey(),
    },
    body: JSON.stringify(input),
    credentials: "include",
  });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(errJson.detail || errJson.message || `HTTP ${res.status}`);
  }
  const json = await res.json();
  return json.data;
}

export async function overrideLearningPlan(planId: string | number, input: LearningPlanOverrideInput, locale: Locale, auditReason: string) {
  const res = await fetch(`/api/v1/learning-plans/${planId}/override`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "X-Locale": locale,
      "X-Audit-Reason": auditReason,
    },
    body: JSON.stringify(input),
    credentials: "include",
  });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(errJson.detail || errJson.message || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function getLessonDetail(lessonId: string | number, locale: Locale): Promise<LessonDetail> {
  const res = await fetch(`/api/v1/lessons/${lessonId}`, {
    method: "GET",
    headers: {
      "Accept": "application/json",
      "X-Locale": locale,
    },
    credentials: "include",
  });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(errJson.detail || errJson.message || `HTTP ${res.status}`);
  }
  const json = await res.json();
  return json.data;
}

export async function listLearningPlans(locale: Locale, q?: { status?: string; learner_id?: number; teacher_id?: number; page?: number }): Promise<LearningPlanItem[]> {
  const params = new URLSearchParams();
  if (q?.status) params.set("status", q.status);
  if (q?.learner_id !== undefined) params.set("learner_id", String(q.learner_id));
  if (q?.teacher_id !== undefined) params.set("teacher_id", String(q.teacher_id));
  if (q?.page !== undefined) params.set("page", String(q.page));
  const queryStr = params.toString() ? `?${params.toString()}` : "";

  const res = await fetch(`/api/v1/learning-plans${queryStr}`, {
    method: "GET",
    headers: {
      "Accept": "application/json",
      "X-Locale": locale,
    },
    credentials: "include",
  });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(errJson.detail || errJson.message || `HTTP ${res.status}`);
  }
  const json = await res.json();
  return Array.isArray(json.data) ? json.data : [];
}
