import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

const dir = mkdtempSync(join(process.cwd(), ".shell-test-"));
let shells;
try {
  const source = readFileSync(new URL("../../src/components/layout/shells.tsx", import.meta.url), "utf8");
  const out = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const file = join(dir, "shells.cjs");
  writeFileSync(file, out);
  shells = require(file);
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

test("public header only exposes allowed local navigation and optional settings",()=>{
 const html=render(shells.PublicShell,{locale:"en",links:[{href:"/programs",label:"Programs",current:true},{href:"//evil.invalid",label:"Bad"},{href:"javascript:alert(1)",label:"Bad"}],preferences:createElement("span",null,"Display settings")});
 assert.match(html,/class="usayd-public-mobile-nav"/);
 assert.match(html,/class="usayd-public-desktop-nav"/);
 assert.match(html,/aria-current="page"/);
 assert.match(html,/Display settings/);
 assert.doesNotMatch(html,/evil\.invalid|javascript:/);
 assert.equal((html.match(/<main\b/g)||[]).length,1);
});

test("public footer localizes the preparation state and only repeats safe destinations",()=>{
 for(const locale of ["ar","en"]){
  const html=render(shells.PublicShell,{locale,links:[{href:"/programs",label:"Programs"},{href:"//evil.invalid",label:"Bad"}]});
  const footer=html.match(/<footer[\s\S]*?<\/footer>/)?.[0];
  assert.ok(footer);
  assert.match(footer,/href="\/programs"/);
  assert.match(footer,locale==="ar"?/الحجز والاشتراك غير متاحين حاليًا/:/Booking and enrollment are currently unavailable/);
  assert.doesNotMatch(footer,/evil\.invalid|href="\/login"/);
 }
});

test("each shell renders a localized skip link before navigation and focusable main",()=>{
 for(const locale of ["ar","en"]){
  for(const component of [shells.PublicShell,shells.AuthShell,shells.RoleShell]){
   const html=render(component,{locale,role:"learner",links:[]});
   const skip=html.indexOf('href="#main"');assert.ok(skip>=0);assert.ok(skip<html.indexOf("<main"));
   assert.match(html,locale==="ar"?/انتقل إلى المحتوى الرئيسي/:/Skip to main content/);
   assert.equal((html.match(/id="main"/g)||[]).length,1);
   assert.match(html,/<main[^>]*tabindex="-1"/i);
  }
 }
});
