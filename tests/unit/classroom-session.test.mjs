import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  classifyDeviceError,
  formatCoverageDuration,
  isRecordingStrictlyDisabled,
  isTokenExpiringSoon,
  safeLiveKitUrl,
} from "../../src/components/classroom/classroom-session.ts";

test("safeLiveKitUrl permits wss and loopback ws only", () => {
  assert.equal(safeLiveKitUrl("wss://livekit.example.com"), "wss://livekit.example.com/");
  assert.equal(safeLiveKitUrl("ws://127.0.0.1:7880"), "ws://127.0.0.1:7880/");
  assert.equal(safeLiveKitUrl("ws://localhost:7880"), "ws://localhost:7880/");
  assert.equal(safeLiveKitUrl("ws://livekit.example.com"), null);
  assert.equal(safeLiveKitUrl("https://livekit.example.com"), null);
  assert.equal(safeLiveKitUrl("wss://user:pass@livekit.example.com"), null);
  assert.equal(safeLiveKitUrl(""), null);
});

test("isRecordingStrictlyDisabled fails closed if either flag is true", () => {
  assert.equal(isRecordingStrictlyDisabled(false, false), true);
  assert.equal(isRecordingStrictlyDisabled(undefined, false), true);
  assert.equal(isRecordingStrictlyDisabled(false, undefined), true);
  assert.equal(isRecordingStrictlyDisabled(true, false), false);
  assert.equal(isRecordingStrictlyDisabled(false, true), false);
  assert.equal(isRecordingStrictlyDisabled(true, true), false);
});

test("classifyDeviceError classifies permission and missing device failures", () => {
  assert.equal(classifyDeviceError({ name: "NotAllowedError" }), "denied");
  assert.equal(classifyDeviceError({ name: "PermissionDeniedError" }), "denied");
  assert.equal(classifyDeviceError({ name: "NotFoundError" }), "not-found");
  assert.equal(classifyDeviceError(new Error("boom")), "error");
});

test("formatCoverageDuration formats mm:ss safely", () => {
  assert.equal(formatCoverageDuration(0), "00:00");
  assert.equal(formatCoverageDuration(125), "02:05");
  assert.equal(formatCoverageDuration(-10), "00:00");
  assert.equal(formatCoverageDuration(3661), "61:01");
});

test("isTokenExpiringSoon detects tokens inside threshold", () => {
  const now = Date.parse("2026-12-28T12:00:00Z");
  assert.equal(isTokenExpiringSoon("2026-12-28T12:00:30Z", now), true);
  assert.equal(isTokenExpiringSoon("2026-12-28T12:05:00Z", now), false);
  assert.equal(isTokenExpiringSoon(undefined, now), false);
});

test("classroom client sources never contain LiveKit API secrets or recording enablement", () => {
  const dir = path.resolve("src/components/classroom");
  for (const file of fs.readdirSync(dir)) {
    const content = fs.readFileSync(path.join(dir, file), "utf8");
    assert.doesNotMatch(content, /LIVEKIT_API_SECRET/);
    assert.doesNotMatch(content, /NEXT_PUBLIC_LIVEKIT_.*SECRET/);
    assert.doesNotMatch(content, /roomRecord\s*:\s*true/);
  }
});
