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

test("v0.11.0 producer pin manifest is well-formed and pins 61 operations at exact SHA",()=>{
  const pin11=JSON.parse(read("implemented-v0.11.0.manifest.json"));
  assert.equal(pin11.producer,"mykholy/usayd-api");
  assert.equal(pin11.version,"0.11.0");
  assert.equal(pin11.operation_count,61);
  assert.match(pin11.commit,/^[0-9a-f]{40}$/);
  assert.match(pin11.blob,/^[0-9a-f]{40}$/);
  assert.match(pin11.sha256,/^[0-9a-f]{64}$/);
  assert.equal(pin11.commit,"a863e26350b9cebe1d0ce8b0319ef90600c9208f");
  assert.equal(pin11.sha256,"2bf0b1257b15ec9cf3c71051628967ae8e39c422174dbc2e204ec6a023592926");
});

test("v0.12.0 producer pin manifest is well-formed and pins 62 operations at exact SHA",()=>{
  const pin12=JSON.parse(read("implemented-v0.12.0.manifest.json"));
  assert.equal(pin12.producer,"mykholy/usayd-api");
  assert.equal(pin12.version,"0.12.0");
  assert.equal(pin12.operation_count,62);
  assert.equal(pin12.commit,"6172e506245f284121ecc95b93886fc9288a693c");
  assert.equal(pin12.blob,"dc07034f46ff196d433949cd8a0f223dceb23316");
  assert.equal(pin12.sha256,"e3fc87dd17496b263991dd592b2597b57b6396eb71afa663d28641badb537af7");
});

test("v0.15.0 producer pin manifest is well-formed and pins 69 operations at exact SHA",()=>{
  const pin15=JSON.parse(read("implemented-v0.15.0.manifest.json"));
  assert.equal(pin15.producer,"mykholy/usayd-api");
  assert.equal(pin15.version,"0.15.0");
  assert.equal(pin15.operation_count,69);
  assert.match(pin15.commit,/^[0-9a-f]{40}$/);
  assert.match(pin15.blob,/^[0-9a-f]{40}$/);
  assert.match(pin15.sha256,/^[0-9a-f]{64}$/);
  assert.equal(pin15.commit,"881dd568206eb608d09827d5c99388ad068f525d");
  assert.equal(pin15.blob,"45a7ff00e618b511f48de671641605fe8700a04e");
  assert.equal(pin15.sha256,"fb8c4988a61a3284b29719b4ef9e1690c41e1b9a465ea256c0cc9b97eeb1876d");
});

test("v0.18.0 producer pin manifest is well-formed and pins 79 operations at exact SHA",()=>{
  const pin18=JSON.parse(read("implemented-v0.18.0.manifest.json"));
  assert.equal(pin18.producer,"mykholy/usayd-api");
  assert.equal(pin18.version,"0.18.0");
  assert.equal(pin18.operation_count,79);
  assert.match(pin18.commit,/^[0-9a-f]{40}$/);
  assert.match(pin18.blob,/^[0-9a-f]{40}$/);
  assert.match(pin18.sha256,/^[0-9a-f]{64}$/);
  assert.equal(pin18.commit,"53a0014110cf12cc9969cbd87ad0c0f77231f29b");
  assert.equal(pin18.blob,"f255eaa0d7c4538e4ef3b0766aad7f71d023b3dc");
  assert.equal(pin18.sha256,"8fbb5073547b69a106644a70a7c570a4b7291f98a829ce1f2928f06d756b02a4");
});



