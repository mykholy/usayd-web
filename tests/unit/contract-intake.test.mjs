import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";

const read=name=>readFileSync(new URL("../../contracts/"+name,import.meta.url));
const pin=JSON.parse(read("implemented-v0.3.0.manifest.json"));
const bytes=read("implemented-v0.3.0.json");
const spec=JSON.parse(bytes);
const digest=value=>createHash("sha256").update(value).digest("hex");
const verbs=new Set(["get","post","put","patch","delete","options","head","trace"]);
function verifyBytes(value,expected){
  assert.equal(digest(value),expected,"producer contract bytes differ from verified CI pin");
}
function verifyExcerpt(excerpt,contract,manifest){
  assert.equal(excerpt.producer,manifest.producer);
  assert.equal(excerpt.version,manifest.version);
  assert.equal(excerpt.blob,manifest.blob);
  for(const [path,methods] of Object.entries(excerpt.operations)){
    for(const [method,op] of Object.entries(methods)){
      assert.deepEqual(op,contract.paths[path]?.[method],path+" "+method);
    }
  }
  for(const section of ["schemas","parameters","securitySchemes"]){
    for(const [key,value] of Object.entries(excerpt[section]??{})){
      assert.deepEqual(value,contract.components[section]?.[key],section+" "+key);
    }
  }
}
test("full implemented bytes match independently verified main CI SHA256 and Git blob",()=>{
  verifyBytes(bytes,pin.sha256);
  assert.equal(spec.info.version,pin.version);
  assert.equal(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex"),pin.blob);
  assert.equal(pin.main_ci_run,47687663668);
  assert.equal(pin.artifact_id,16003482801);
});
test("all 19 implemented operations have unique IDs; every reference is local and resolves",()=>{
  const ids=[];
  for(const [path,methods] of Object.entries(spec.paths)){
    assert.doesNotMatch(path,/\/test\//);
    for(const [method,op] of Object.entries(methods)){
      if(!verbs.has(method))continue;
      assert.ok(typeof op.operationId==="string"&&op.operationId.length);
      ids.push(op.operationId);
    }
  }
  assert.equal(ids.length,pin.operation_count);
  assert.equal(new Set(ids).size,ids.length);
  function walk(value){
    if(!value||typeof value!=="object")return;
    if(Object.hasOwn(value,"$ref")){
      const ref=value.$ref;
      assert.ok(typeof ref==="string"&&ref.startsWith("#/"));
      let target=spec;
      for(const key of ref.slice(2).split("/").map(x=>x.replaceAll("~1","/").replaceAll("~0","~"))){
        assert.ok(target&&Object.hasOwn(target,key),"unresolved local reference");
        target=target[key];
      }
    }
    Object.values(value).forEach(walk);
  }
  walk(spec);
});
test("existing read and regional PATCH SDK excerpts match the full implemented contract exactly",()=>{
  for(const name of ["implemented-read-v0.3.0.json","implemented-regional-write-v0.3.0.json"]){
    verifyExcerpt(JSON.parse(read(name)),spec,pin);
  }
});
test("altered bytes, version and operation schemas are rejected",()=>{
  assert.throws(()=>verifyBytes(Buffer.concat([bytes,Buffer.from(" ")]),pin.sha256));
  const excerpt=JSON.parse(read("implemented-read-v0.3.0.json"));
  assert.throws(()=>verifyExcerpt({...excerpt,version:"0.0.0"},spec,pin));
  const changed=structuredClone(excerpt);
  changed.operations["/api/v1/me"].get.operationId="invented";
  assert.throws(()=>verifyExcerpt(changed,spec,pin));
});
