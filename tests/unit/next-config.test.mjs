import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const src = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8");
const code = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const mod = await import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));

const validSha = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";

test("resolveReleaseRevision accepts valid 40-char lowercase hex SHA from env", () => {
  assert.equal(mod.resolveReleaseRevision({ USAYD_RELEASE_REVISION: validSha }, () => "ignored"), validSha);
  assert.equal(mod.resolveReleaseRevision({ USAYD_RELEASE_REVISION: `  ${validSha}  ` }, () => "ignored"), validSha);
});

test("resolveReleaseRevision rejects invalid explicit env SHA instead of falling back", () => {
  for (const bad of ["main", validSha.toUpperCase(), validSha.slice(0, 39), validSha + "0", "z".repeat(40)]) {
    assert.equal(mod.resolveReleaseRevision({ USAYD_RELEASE_REVISION: bad }, () => validSha), null);
  }
});

test("resolveReleaseRevision falls back to git HEAD when env is absent or blank", () => {
  assert.equal(mod.resolveReleaseRevision({}, () => validSha), validSha);
  assert.equal(mod.resolveReleaseRevision({ USAYD_RELEASE_REVISION: "   " }, () => validSha), validSha);
  assert.equal(mod.resolveReleaseRevision({}, () => "invalid"), null);
  assert.equal(mod.resolveReleaseRevision({}, () => undefined), null);
});

test("next.config headers() emits X-Usayd-Revision on /:path* when resolved", async () => {
  const headers = await mod.default.headers();
  assert.ok(Array.isArray(headers));
  if (headers.length > 0) {
    assert.equal(headers[0].source, "/:path*");
    const entry = headers[0].headers.find((h) => h.key === "X-Usayd-Revision");
    assert.ok(entry);
    assert.match(entry.value, /^[a-f0-9]{40}$/);
  }
});
