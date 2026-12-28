import test from "node:test";
import assert from "node:assert/strict";
import { isValidIanaTimezone, resolveUserTimezone, formatLocalDateTime, localInputToUtcIso, addMinutesUtcIso } from "../../src/lib/preferences/timezone.ts";

test("timezone helpers validate IANA zones and convert datetime-local to UTC ISO", () => {
  assert.equal(isValidIanaTimezone("Africa/Cairo"), true);
  assert.equal(isValidIanaTimezone("Asia/Riyadh"), true);
  assert.equal(isValidIanaTimezone("Invalid/Zone_123"), false);
  assert.equal(resolveUserTimezone("Africa/Cairo"), "Africa/Cairo");
  assert.ok(isValidIanaTimezone(resolveUserTimezone("Bad/Zone")));
  const formatted = formatLocalDateTime("2026-12-30T10:00:00Z", "en", "Africa/Cairo");
  assert.match(formatted, /2026/);
  assert.match(formatted, /GMT\+2|12:00/);
  const utc = localInputToUtcIso("2026-12-30T12:00");
  assert.ok(utc && utc.endsWith("Z"));
  assert.equal(localInputToUtcIso("not-a-date"), null);
  assert.equal(addMinutesUtcIso("2026-12-30T10:00:00Z", 45), "2026-12-30T10:45:00Z");
  assert.equal(addMinutesUtcIso("2026-12-30T10:00:00Z", 0), null);
});
