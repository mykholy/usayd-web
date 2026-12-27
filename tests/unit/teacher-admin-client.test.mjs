import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const req = createRequire(import.meta.url), root = process.cwd(), tmp = mkdtempSync(join(root, ".ta-test-"));
const cc = (a, b) => { const p = join(tmp, b); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, ts.transpileModule(readFileSync(join(root, a), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText); return p; };
let mod;
try { writeFileSync(join(tmp, "package.json"), '{"type":"commonjs"}'); cc("src/lib/forms/problem-errors.ts", "forms/problem-errors.js"); cc("src/lib/api/browser-session.ts", "api/browser-session.js"); mod = req(cc("src/lib/api/mvp-client.ts", "api/mvp-client.js")); } finally { rmSync(tmp, { recursive: true, force: true }); }

const { createMvpClient, MvpApiError } = mod;
const BASE = "https://academy.example.invalid";
const j = (b, s = 200, t = "application/json") => new Response(JSON.stringify(b), { status: s, headers: { "content-type": t } });
const prob = (s, errors) => j({ type: "about:blank", title: "Err", status: s, detail: "SENSITIVE", instance: "/x", ...(errors ? { errors } : {}) }, s, "application/problem+json");
const rep = (status) => ({ id: "r1", booking_id: "b1", status, summary: "Summary", strengths: "Good", next_steps: "Review", homework: "Ayah 1-5", attendance_status: "present", published_at: status === "published" ? "2026-12-28T11:00:00Z" : null });

test("teacher saveLessonReport sends draft and published payloads with Idempotency-Key and CSRF", async () => {
  const sent = [];
  const c = createMvpClient({ locale: "en", baseUrl: BASE, getCsrfToken: () => "xsrf-t", fetcher: async (u, i) => {
    sent.push({ p: new URL(String(u)).pathname, m: i.method, h: i.headers, b: JSON.parse(i.body) });
    return j({ data: rep(JSON.parse(i.body).status) }, 201);
  } });
  const draft = await c.saveLessonReport("b1", { status: "draft", summary: "Summary", strengths: "Good", next_steps: "Review", homework: "Ayah 1-5", attendance_status: "present" }, "idem-draft-1234");
  const pub = await c.saveLessonReport("b1", { status: "published", summary: "Summary", strengths: "Good", next_steps: "Review", homework: "Ayah 1-5", attendance_status: "present" }, "idem-pub-12345");
  assert.equal(draft.status, "draft");
  assert.equal(pub.status, "published");
  assert.equal(sent[0].h["Idempotency-Key"], "idem-draft-1234");
  assert.equal(sent[1].h["Idempotency-Key"], "idem-pub-12345");
  assert.equal(sent[0].h["X-XSRF-TOKEN"], "xsrf-t");
  assert.equal(sent[0].b.status, "draft");
  assert.equal(sent[1].b.status, "published");
});

test("teacher report maps 403/409/422 RFC 7807 validation errors without leaking detail or retrying", async () => {
  for (const status of [403, 409, 422]) {
    let calls = 0;
    const c = createMvpClient({ locale: "ar", baseUrl: BASE, getCsrfToken: () => "t", fetcher: async () => (calls++, prob(status, status === 422 ? { strengths: ["too long"], next_steps: ["invalid"] } : undefined)) });
    await assert.rejects(
      c.saveLessonReport("b1", { status: "published", summary: "s", attendance_status: "present" }, "idem-err-12345"),
      (e) => e instanceof MvpApiError && e.status === status && !e.message.includes("SENSITIVE") && (status !== 422 || (!!e.problem?.fieldErrors.strengths && !!e.problem?.fieldErrors.next_steps)),
    );
    assert.equal(calls, 1);
  }
});

test("admin feature flags enforce mandatory reason client-side and fail closed on 403 for flags & metrics", async () => {
  let calls = 0;
  const c = createMvpClient({ locale: "en", baseUrl: BASE, getCsrfToken: () => "t", fetcher: async (u, i) => {
    calls++;
    if (i.method === "PUT") return j({ data: { key: "checkout_enabled", enabled: true, description: "Checkout", updated_at: "2026-12-27T00:00:00Z" } });
    return prob(403);
  } });
  assert.throws(() => c.updateFeatureFlag("checkout_enabled", { enabled: true, reason: "" }), (e) => e.kind === "validation" && e.status === 422);
  assert.throws(() => c.updateFeatureFlag("checkout_enabled", { enabled: true, reason: "   \n\t " }), (e) => e.kind === "validation" && e.status === 422);
  assert.equal(calls, 0);
  const updated = await c.updateFeatureFlag("checkout_enabled", { enabled: true, reason: "  Owner approved  " });
  assert.equal(updated.enabled, true);
  await assert.rejects(c.listFeatureFlags(), (e) => e.status === 403 && e.problem?.kind === "forbidden");
  await assert.rejects(c.getQueueMetrics(), (e) => e.status === 403 && e.problem?.kind === "forbidden");
});

test("queue metrics rejects non-object JSON payload", async () => {
  const c = createMvpClient({ locale: "en", baseUrl: BASE, fetcher: async () => j(["bad"]) });
  await assert.rejects(c.getQueueMetrics(), (e) => e.kind === "contract");
});
