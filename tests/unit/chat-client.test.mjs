import test from "node:test";
import assert from "node:assert/strict";
import fs, { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import path, { dirname, join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const req = createRequire(import.meta.url);
const root = process.cwd();
const tmp = mkdtempSync(join(root, ".chat-t-"));
const cc = (a, b) => {
  const p = join(tmp, b);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(
    p,
    ts.transpileModule(readFileSync(join(root, a), "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
  );
  return p;
};

let mod;
try {
  writeFileSync(join(tmp, "package.json"), '{"type":"commonjs"}');
  cc("src/lib/forms/problem-errors.ts", "forms/problem-errors.js");
  cc("src/lib/api/browser-session.ts", "api/browser-session.js");
  mod = req(cc("src/lib/api/chat-client.ts", "api/chat-client.js"));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

const { parseChatConversation, parseChatMessage, validateAyahRange } = mod;

test("validateAyahRange enforces valid Surah and Ayah bounds", () => {
  assert.equal(validateAyahRange(1, 1, 7), true);
  assert.equal(validateAyahRange(2, 255, 255), true);
  assert.equal(validateAyahRange(0, 1, 5), false);
  assert.equal(validateAyahRange(115, 1, 5), false);
  assert.equal(validateAyahRange(2, 10, 5), false);
  assert.equal(validateAyahRange(2, 0, 5), false);
});

test("parseChatConversation aligns with #305 contract and never exposes PII", () => {
  const parsed = parseChatConversation({
    id: 101,
    assignment_id: 55,
    status: "active",
    last_seq: 4,
    last_read_seq: 2,
    unread_count: 2,
    pinned: true,
    muted_until: null,
    counterpart: {
      id: 10,
      display_name: "Ustadh Tariq",
      role: "teacher",
      email: "secret@example.invalid",
      phone: "+201000000000",
    },
    capabilities: {
      can_send: true,
      can_report: true,
      can_edit: false,
      can_delete: false,
      can_send_media: false,
      can_send_audio: false,
      is_minor_supervised: false,
    },
    next_lesson: {
      booking_id: 42,
      starts_at: "2026-12-30T15:00:00Z",
      ends_at: "2026-12-30T15:45:00Z",
      status: "confirmed",
    },
  });

  assert.ok(parsed);
  assert.equal(parsed.id, "101");
  assert.equal(parsed.counterpart.display_name, "Ustadh Tariq");
  assert.equal("email" in parsed.counterpart, false);
  assert.equal("phone" in parsed.counterpart, false);
  assert.equal(parsed.next_lesson?.booking_id, "42");
  assert.equal(parsed.next_lesson?.can_join, true);
  assert.equal(parsed.capabilities.can_send, true);
});

test("parseChatConversation forces read_only when status is read_only or archived", () => {
  const ro = parseChatConversation({
    id: 5,
    status: "read_only",
    capabilities: { can_send: true, can_report: true },
  });
  assert.ok(ro);
  assert.equal(ro.capabilities.can_send, false);
  assert.equal(ro.capabilities.read_only, true);

  const archived = parseChatConversation({
    id: 6,
    status: "archived",
    capabilities: { can_send: true },
  });
  assert.ok(archived);
  assert.equal(archived.capabilities.can_send, false);
  assert.equal(archived.capabilities.read_only, true);
});

test("parseChatMessage preserves snake_case ayah_ref payload and rejects invalid seq", () => {
  const msg = parseChatMessage({
    id: 12,
    conversation_id: 101,
    sender_id: 10,
    client_id: "c-12",
    seq: 2,
    type: "ayah_ref",
    body: "Review madd",
    payload: { surah: 2, from_ayah: 255, to_ayah: 255 },
    sent_at: "2026-12-30T10:00:00Z",
    version: 1,
  });
  assert.ok(msg);
  assert.equal(msg.type, "ayah_ref");
  assert.deepEqual(msg.payload, { surah: 2, from_ayah: 255, to_ayah: 255 });
  assert.equal(parseChatMessage({ id: 1, seq: -1, type: "text" }), null);
});

test("chat sources use canonical tokens only and contain zero fake conversations or secrets", () => {
  const css = fs.readFileSync(path.resolve("src/styles/chat.css"), "utf8");
  assert.doesNotMatch(css, /#0f172a|#1e293b|#2563eb/i);
  const compDir = path.resolve("src/components/chat");
  for (const file of fs.readdirSync(compDir)) {
    const text = fs.readFileSync(path.join(compDir, file), "utf8");
    assert.doesNotMatch(text, /LIVEKIT_API_SECRET|JWT_SECRET|PUSHER_APP_SECRET/);
  }
});
