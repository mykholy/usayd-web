import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
test("framework and package manager are pinned stable releases", () => {
  for (const value of [pkg.dependencies.next, pkg.dependencies.react, pkg.dependencies["react-dom"]]) assert.match(value, /^\d+\.\d+\.\d+$/);
  assert.match(pkg.packageManager, /^pnpm@\d+\.\d+\.\d+$/);
  assert.equal(pkg.private, true);
});
test("strict type checking is enabled", () => {
  const config = JSON.parse(readFileSync(new URL("../../tsconfig.json", import.meta.url), "utf8"));
  assert.equal(config.compilerOptions.strict, true);
  assert.equal(config.compilerOptions.noEmit, true);
});
