import { createIdempotencyKey } from "./mvp-client";
import type { Locale } from "../preferences/display";

export type BulkAvailabilityInput = {
  slots: { starts_at: string; ends_at: string; program_id?: number }[];
};

export type LearningPlanOverrideInput = {
  reason?: string;
  purpose?: string;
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
