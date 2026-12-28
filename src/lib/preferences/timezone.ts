import type { Locale } from "./display";

export function isValidIanaTimezone(tz: string | null | undefined): tz is string {
  if (!tz || typeof tz !== "string" || !tz.trim()) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

export function browserTimezone(): string {
  try {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidIanaTimezone(detected) ? detected : "UTC";
  } catch {
    return "UTC";
  }
}

export function resolveUserTimezone(preferred?: string | null): string {
  if (isValidIanaTimezone(preferred)) return preferred.trim();
  return browserTimezone();
}

export function formatLocalDateTime(iso: string, locale: Locale, timeZone: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  const tz = isValidIanaTimezone(timeZone) ? timeZone : "UTC";
  return new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "shortOffset",
  }).format(d);
}

/**
 * Converts a `<input type="datetime-local">` string (interpreted in the browser's local timezone)
 * to a canonical UTC ISO-8601 string (`YYYY-MM-DDTHH:mm:ssZ`).
 */
export function localInputToUtcIso(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) return null;
  const d = new Date(trimmed);
  if (!Number.isFinite(d.getTime())) return null;
  return d.toISOString().slice(0, 19) + "Z";
}

export function addMinutesUtcIso(startUtcIso: string, minutes: number): string | null {
  const d = new Date(startUtcIso);
  if (!Number.isFinite(d.getTime()) || !Number.isInteger(minutes) || minutes < 1 || minutes > 480) return null;
  return new Date(d.getTime() + minutes * 60_000).toISOString().slice(0, 19) + "Z";
}
