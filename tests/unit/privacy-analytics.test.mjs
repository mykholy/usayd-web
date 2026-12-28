import test from "node:test";
import assert from "node:assert/strict";
import { PrivacyAnalytics } from "../../src/lib/analytics/privacy-analytics.ts";

test("PrivacyAnalytics tracks anonymous events without PII", () => {
  const analytics = new PrivacyAnalytics();
  analytics.track("page_view", { route: "/", locale: "ar", theme: "dark" });
  const events = analytics.getEvents();
  assert.equal(events.length, 1);
  assert.equal(events[0].name, "page_view");
  assert.deepEqual(events[0].properties, { route: "/", locale: "ar", theme: "dark" });
  assert.equal(typeof events[0].timestamp, "number");
});

test("PrivacyAnalytics strictly rejects PII properties (email, password, token, name, phone)", () => {
  const analytics = new PrivacyAnalytics();
  for (const badKey of ["email", "userEmail", "password", "authToken", "fullName", "phone"]) {
    assert.throws(() => {
      analytics.track("test_event", { [badKey]: "secret" });
    }, /PII/);
  }
});

test("PrivacyAnalytics bounds event queue to max queue size", () => {
  const analytics = new PrivacyAnalytics();
  for (let i = 0; i < 150; i++) {
    analytics.track("event_" + i, { index: i });
  }
  const events = analytics.getEvents();
  assert.equal(events.length, 100);
  assert.equal(events[0].name, "event_50");
  assert.equal(events[99].name, "event_149");
});
