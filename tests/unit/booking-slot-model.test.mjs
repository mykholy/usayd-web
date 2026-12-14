import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";

const input = readFileSync(new URL("../../src/components/journey/booking-slot-model.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(input, {compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {buildBookingSlotDisplay} = await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));

const before = {id:"earlier",startsAtUtc:"2026-11-01T05:10:00Z",endsAtUtc:"2026-11-01T05:40:00Z"};
const after = {id:"later",startsAtUtc:"2026-11-01T06:10:00Z",endsAtUtc:"2026-11-01T06:40:00Z"};
const zones = {learnerZone:"America/New_York",teacherZone:"Africa/Cairo"};

test("DST fold keeps same wall times distinct and preserves UTC order without mutating the input",()=>{
  const slots = [after,before];
  const result = buildBookingSlotDisplay("en", zones, slots);
  assert.deepEqual(result.map(s=>s.id),["earlier","later"]);
  assert.deepEqual(slots.map(s=>s.id),["later","earlier"]);
  assert.match(result[0].learnerTime,/GMT-4/);
  assert.match(result[1].learnerTime,/GMT-5/);
  assert.match(result[0].teacherTime,/GMT\+2/);
  assert.equal(result[0].startsAtUtc,before.startsAtUtc);
});
test("ranges preserve the date on each side of midnight in the respective time zone",()=>{
  const result=buildBookingSlotDisplay("en",zones,[{id:"cross-day",startsAtUtc:"2026-12-11T21:50:00Z",endsAtUtc:"2026-12-11T22:20:00Z"}]);
  assert.match(result[0].teacherTime,/Dec 11.*Dec 12/);
  assert.match(result[0].learnerTime,/Dec 11.*Dec 11/);
});
test("empty slots are allowed but duplicates, malformed or reversed UTC and invalid zones are rejected",()=>{
  assert.deepEqual(buildBookingSlotDisplay("ar",zones,[]),[]);
  for(const invalid of [
    [before,before],
    [{...before,id:" "}],
    [{...before,startsAtUtc:"2026-02-30T05:10:00Z"}],
    [{...before,startsAtUtc:"2026-11-01T01:10:00-04:00"}],
    [{...before,endsAtUtc:before.startsAtUtc}],
    [{...before,endsAtUtc:"2026-11-01T04:10:00Z"}],
  ])assert.throws(()=>buildBookingSlotDisplay("en",zones,invalid),RangeError);
  for(const invalidZone of ["","Mars/Olympus","+02:00"," Africa/Cairo "]) {
    assert.throws(()=>buildBookingSlotDisplay("en",{...zones,teacherZone:invalidZone},[before]),RangeError);
  }
});
