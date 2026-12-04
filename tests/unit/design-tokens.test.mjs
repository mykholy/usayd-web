import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const tokens=JSON.parse(readFileSync(new URL("../../src/styles/tokens.color.v0.4.json",import.meta.url),"utf8"));
const css=readFileSync(new URL("../../src/styles/usayd-primitives.css",import.meta.url),"utf8");
test("canonical palette values are present in each exact theme block",()=>{
  for(const theme of ["light","dark"]){
    const block=css.match(new RegExp('\\[data-theme="'+theme+'"\\]\\s*\\{([^}]+)\\}'))?.[1];
    assert.ok(block,theme);
    for(const [key,value] of Object.entries(tokens[theme]))assert.ok(block.includes("--"+key+":"+value),theme+" "+key);
  }
});
test("no design-only spec navigation",()=>assert.doesNotMatch(css,/\.u-specbar|\.u-spec-bar/));
