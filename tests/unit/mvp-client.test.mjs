import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const req = createRequire(import.meta.url), root = process.cwd(), tmp = mkdtempSync(join(root, ".mvp-t-"));
const cc = (a, b) => { const p = join(tmp, b); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, ts.transpileModule(readFileSync(join(root, a), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText); return p; };
let mod;
try { writeFileSync(join(tmp, "package.json"), '{"type":"commonjs"}'); cc("src/lib/forms/problem-errors.ts", "forms/problem-errors.js"); cc("src/lib/api/browser-session.ts", "api/browser-session.js"); mod = req(cc("src/lib/api/mvp-client.ts", "api/mvp-client.js")); } finally { rmSync(tmp, { recursive: true, force: true }); }

const { createMvpClient, MvpApiError, minorUnitsToDecimal, normalizeUtcIso, safeHttpsUrl } = mod;
const BASE = "https://academy.example.invalid";
const j = (b, s = 200, t = "application/json") => new Response(JSON.stringify(b), { status: s, headers: { "content-type": t } });
const mk = { code: "EG", name: "EG", name_ar: "م", name_en: "E", currency_code: "EGP", default_timezone: "UTC", waitlist_only: false };
const pl = { code: "q4", market_code: "EG", program_slug: "q", name: "Q4", currency_code: "EGP", unit_amount_minor: 50000, fraction_digits: 2, lessons_per_month: 4, billing_period: "monthly" };
const pg = { id: "1", slug: "q", title: "Q", summary: "S", level: "b", audience: "a", duration_minutes: 30 };
const sl = { id: "s1", teacher_id: "t1", program_id: "1", starts_at: "2026-12-28T10:00:00Z", ends_at: "2026-12-28T10:30:00Z", status: "available" };
const bk = { id: "b1", learner_id: "l1", teacher_id: "t1", slot_id: "s1", program_id: "1", subscription_id: "u1", starts_at: sl.starts_at, ends_at: sl.ends_at, status: "confirmed", meeting_url: null };
const jn = { booking_id: "b1", can_join: true, window_status: "open", starts_at: sl.starts_at, ends_at: sl.ends_at, meeting_url: "https://meet.example.invalid/r" };
const rp = { id: "r1", booking_id: "b1", status: "published", summary: "G", strengths: "M", next_steps: "R", homework: "1-5", attendance_status: "present", published_at: sl.ends_at };
const sb = { id: "u1", plan_code: "q4", status: "active", credits_remaining: 4, currency_code: "EGP", current_period_start: sl.starts_at, current_period_end: sl.ends_at };
const qt = { plan_code: "q4", market_code: "EG", currency_code: "EGP", fraction_digits: 2, subtotal_minor: 50000, discount_minor: 5000, tax_minor: 0, total_minor: 45000, checkout_enabled: false, expires_at: sl.ends_at };
const fl = { key: "k", enabled: false, description: "G", updated_at: sl.starts_at };

test("all 15 endpoints send credentials:include, CSRF and Idempotency-Key", async () => {
  const calls = [], routes = {
    "GET /api/v1/public/markets": { data: [mk] }, "GET /api/v1/public/pricing": { data: [pl] }, "GET /api/v1/programs": { data: [pg] },
    "GET /api/v1/programs/q": { data: { ...pg, description: "D", pricing_plans: [pl] } }, "GET /api/v1/booking/available-slots": { data: [sl] },
    "GET /api/v1/bookings": { data: [bk] }, "POST /api/v1/bookings": { data: bk }, "POST /api/v1/lessons/b1/join": { data: jn },
    "GET /api/v1/lessons/b1/report": { data: rp }, "POST /api/v1/lessons/b1/report": { data: rp }, "GET /api/v1/subscriptions": { data: [sb] },
    "POST /api/v1/me/checkout-quotes": { data: qt }, "GET /api/v1/admin/feature-flags": { data: [fl] },
    "PUT /api/v1/admin/feature-flags/k": { data: fl }, "GET /api/v1/queue/metrics": { pending_jobs: 0 },
  };
  const c = createMvpClient({ locale: "en", baseUrl: BASE, getCsrfToken: () => "xsrf", fetcher: async (u, i) => {
    const k = `${i.method} ${new URL(String(u)).pathname}`;
    calls.push({ k, h: i.headers, cr: i.credentials, b: i.body ? JSON.parse(i.body) : undefined, m: i.method });
    return routes[k] ? j(routes[k]) : j({}, 404);
  } });
  assert.equal((await c.listMarkets()).data.length, 1); assert.equal((await c.listPricing({ market_code: "EG" })).data[0].code, "q4");
  assert.equal((await c.listPrograms()).data[0].slug, "q"); assert.equal((await c.getProgram("q")).pricing_plans.length, 1);
  assert.equal((await c.listAvailableSlots()).data[0].id, "s1"); assert.equal((await c.listBookings()).data[0].id, "b1");
  assert.equal((await c.createBooking({ slot_id: "s1" }, "idem-b-1234")).id, "b1"); assert.equal((await c.joinLesson("b1")).can_join, true);
  assert.equal((await c.getLessonReport("b1")).status, "published"); assert.equal((await c.saveLessonReport("b1", { status: "draft", summary: "D", attendance_status: "present" }, "idem-r-1234")).id, "r1");
  assert.equal((await c.listSubscriptions()).data[0].credits_remaining, 4); assert.equal((await c.createCheckoutQuote({ plan_code: "q4" }, "idem-q-1234")).checkout_enabled, false);
  assert.equal((await c.listFeatureFlags()).data[0].key, "k"); assert.equal((await c.updateFeatureFlag("k", { enabled: false, reason: "why" })).enabled, false);
  assert.equal((await c.getQueueMetrics()).pending_jobs, 0); assert.equal(calls.length, 15);
  for (const x of calls) { assert.equal(x.cr, "include"); assert.equal(x.h["X-XSRF-TOKEN"], x.m === "GET" ? undefined : "xsrf"); }
  assert.equal(calls.find((x) => x.k === "POST /api/v1/bookings").h["Idempotency-Key"], "idem-b-1234");
  assert.equal(calls.find((x) => x.k === "POST /api/v1/lessons/b1/report").h["Idempotency-Key"], "idem-r-1234");
  assert.equal(calls.find((x) => x.k === "POST /api/v1/me/checkout-quotes").h["Idempotency-Key"], "idem-q-1234");
  assert.deepEqual(calls.find((x) => x.k === "PUT /api/v1/admin/feature-flags/k").b, { enabled: false, reason: "why" });
});

test("RFC 7807 errors map cleanly without detail leak or POST retries", async () => {
  for (const [s, k] of [[401, "unauthenticated"], [403, "forbidden"], [404, "notFound"], [409, "conflict"], [422, "validation"], [429, "rateLimited"], [503, "unavailable"]]) {
    let n = 0; const c = createMvpClient({ locale: "ar", baseUrl: BASE, getCsrfToken: () => "t", fetcher: async () => (n++, j({ type: "about:blank", title: "E", status: s, detail: "LEAK", instance: "/x", errors: { slot_id: ["x"] } }, s, "application/problem+json")) });
    await assert.rejects(c.createBooking({ slot_id: "s1" }, "idem-nr-1234"), (e) => e instanceof MvpApiError && e.status === s && e.problem?.kind === k && !e.message.includes("LEAK"));
    assert.equal(n, 1);
  }
});

test("missing CSRF, blank reason, bad key, checkout_enabled:true fail closed", async () => {
  let n = 0; const nc = createMvpClient({ locale: "en", baseUrl: BASE, getCsrfToken: () => { throw Error("no"); }, fetcher: async () => (n++, j({ data: bk })) });
  await assert.rejects(nc.createBooking({ slot_id: "s1" }, "idem-cs-1234"), (e) => e.kind === "csrf" && e.status === 419);
  const c = createMvpClient({ locale: "en", baseUrl: BASE, getCsrfToken: () => "t", fetcher: async () => (n++, j({ data: { ...qt, checkout_enabled: true } })) });
  assert.throws(() => c.updateFeatureFlag("f", { enabled: true, reason: " " }), (e) => e.kind === "validation");
  assert.throws(() => c.createBooking({ slot_id: "s1" }, "short"), /idempotency/i); assert.equal(n, 0);
  await assert.rejects(c.createCheckoutQuote({ plan_code: "q4" }, "idem-qt-bad1"), (e) => e.kind === "contract");
});

test("minorUnitsToDecimal, normalizeUtcIso, safeHttpsUrl", () => {
  assert.equal(minorUnitsToDecimal(50000, 2), "500.00"); assert.equal(minorUnitsToDecimal(50005, 3), "50.005"); assert.equal(minorUnitsToDecimal(1200, 0), "1200");
  assert.equal(normalizeUtcIso("2026-12-28T10:00:00.000000Z"), "2026-12-28T10:00:00Z"); assert.equal(normalizeUtcIso("2026-12-28T10:00:00+02:00"), null);
  assert.equal(safeHttpsUrl("https://meet.example.invalid/r"), "https://meet.example.invalid/r"); assert.equal(safeHttpsUrl("javascript:alert(1)"), null);
});
