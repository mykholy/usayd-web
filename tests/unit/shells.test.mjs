import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(process.cwd(), ".shell-test-"));
let shells;
try {
  const source = readFileSync(new URL("../../src/components/layout/shells.tsx", import.meta.url), "utf8");
  const out = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const file = join(dir, "shells.mjs");
  writeFileSync(file, out);
  shells = await import(pathToFileURL(file).href);
} finally { rmSync(dir, { recursive: true, force: true }); }
const render = (component, props) => renderToStaticMarkup(createElement(component, props, createElement("h1", null, "Content")));

test("public and auth shells expose one main landmark and no invented CTA", () => {
  for (const component of [shells.PublicShell, shells.AuthShell]) {
    const html = render(component, { locale: "ar" });
    assert.equal((html.match(/<main\b/g) || []).length, 1);
    assert.match(html, /أكاديمية أُسَيْد/);
    assert.doesNotMatch(html, /href="\/login"/);
  }
});
test("four role shells render only provided local links, not a role switcher", () => {
  for (const role of ["learner", "teacher", "supervisor", "admin"]) {
    const html = render(shells.RoleShell, { locale: "en", role, links: [
      { href: "/app", label: "Home", current: true },
      { href: "//external.invalid", label: "Bad" },
      { href: "javascript:alert(1)", label: "Bad" },
    ] });
    assert.match(html, /<main id="main"/);
    assert.match(html, /aria-current="page"/);
    assert.match(html, /<summary>Menu/);
    assert.doesNotMatch(html, /external\.invalid|javascript:/);
  }
});
