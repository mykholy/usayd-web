export type ClassroomConnectionState =
  | "idle"
  | "checking-devices"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "provider-unavailable"
  | "recording-blocked"
  | "denied"
  | "window-closed"
  | "error"
  | "left";

export type DevicePermissionStatus = "unknown" | "granted" | "denied" | "not-found" | "error";

export type MediaDeviceOption = { deviceId: string; label: string };

/**
 * Only permit secure wss:// URLs in production, plus ws:// on loopback for local LiveKit tests.
 */
export function safeLiveKitUrl(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    const u = new URL(raw.trim());
    const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
    if (u.username || u.password) return null;
    if (u.protocol === "wss:" || (u.protocol === "ws:" && loopback)) {
      return u.href;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Hard safety guard: never connect to a LiveKit session if recording is reported as enabled.
 */
export function isRecordingStrictlyDisabled(
  topLevelRecordingEnabled?: boolean,
  livekitRecordingEnabled?: boolean,
): boolean {
  return topLevelRecordingEnabled !== true && livekitRecordingEnabled !== true;
}

export function classifyDeviceError(error: unknown): DevicePermissionStatus {
  if (!error || typeof error !== "object") return "error";
  const name = "name" in error && typeof error.name === "string" ? error.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
    return "denied";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "not-found";
  }
  return "error";
}

export function formatCoverageDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function isTokenExpiringSoon(expiresAtIso: string | undefined, nowMs = Date.now(), thresholdMs = 60_000): boolean {
  if (!expiresAtIso) return false;
  const exp = Date.parse(expiresAtIso);
  if (!Number.isFinite(exp)) return false;
  return exp - nowMs <= thresholdMs;
}
