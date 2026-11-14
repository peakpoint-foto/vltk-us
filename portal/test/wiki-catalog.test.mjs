import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { validateCatalog, publicCatalog, getEntry } from '../../backend/src/wiki/schema.js';
import { buildCatalog, verifySources, REQUIRED_SOURCES, hash } from '../../tools/wiki/adapters.mjs';

const time = '2026-11-14T00:00:00Z';
const entry = () => ({ key:'medicine:potion:1', kind:'medicine', sourceId:'potion:1', slug:'kim-sang-duoc-tieu', name:'Kim Sáng Dược (tiểu)', aliases:[], summary:'Thuốc hồi phục', icon:'', facts:[{label:'Hồi sinh lực',value:100,unit:'điểm'}], relations:[], verification:'verified', verifiedAt:time });
const catalog = () => ({schemaVersion:1,dataVersion:'a'.repeat(64),generatedAt:time,verifiedAt:time,sourceManifest:[{path:'private.json',sha256:'a'.repeat(64)}],entries:[entry()]});

test('accept valid catalog and lookup without inherited object keys', () => {
  assert.equal(validateCatalog(catalog()).ok,true);
  assert.equal(getEntry(catalog(),'medicine:potion:1').name,'Kim Sáng Dược (tiểu)');
  assert.equal(getEntry(catalog(),'toString'),null);
});
test('reject duplicates, unresolved links and unexpected fields', () => {
  const c=catalog(); c.entries.push(entry());
  assert.ok(validateCatalog(c).errors.some(e=>e.code==='DUPLICATE_KEY'));
  c.entries.pop();c.entries[0].relations=[{type:'source',targetKey:'map:missing'}];
  assert.ok(validateCatalog(c).errors.some(e=>e.code==='BROKEN_RELATION'));
  c.entries[0].password='secret';
  assert.ok(validateCatalog(c).errors.some(e=>e.code==='UNKNOWN_FIELD'));
});
test('reject invalid dates, facts, aliases, icon URLs and malformed input', () => {
  for(const change of [e=>e.verifiedAt=null,e=>e.verifiedAt='2026-02-30T00:00:00Z',e=>e.aliases=[{}],e=>e.facts=[{label:'HP',value:{secret:1}}],e=>e.icon='javascript:alert(1)',e=>e.icon='/assets/../private.json',e=>e.kind='unknown',e=>e.sourceId='../../admin']){
    const c=catalog();change(c.entries[0]);assert.equal(validateCatalog(c).ok,false);
  }
  for(const value of [null,[],{}, {entries:[null]}])assert.equal(validateCatalog(value).ok,false);
});
test('public projection excludes review entries and internal provenance', () => {
  const c=catalog();const pending=entry();pending.key='medicine:potion:2';pending.sourceId='potion:2';pending.verification='needs-review';c.entries.push(pending);
  const result=publicCatalog(c);
  assert.equal(result.entries.length,1);
  assert.equal(Object.hasOwn(result,'sourceManifest'),false);
  assert.doesNotMatch(JSON.stringify(result),/private.json|sha256/);
  c.entries[0].relations=[{type:'related',targetKey:pending.key}];
  assert.throws(()=>publicCatalog(c),/BROKEN_RELATION/);
});
const sources={
  medicines:{items:{'potion:1':{n:'Kim Sáng Dược (tiểu)',intro:'Hồi phục chút ít khí huyết',ic:''},'potion:16':{n:'Thể lực',intro:'Thể lực',ic:''}}},
  heal:{heal:{'potion:1':{hp:[10,10]},'potion:16':{st:[50,20]}}},
};
const manifest={verifiedAt:time,sources:REQUIRED_SOURCES.map(path=>({path,sha256:'a'.repeat(64)})),checks:['drink-runtime-hp-mp-product']};
test('build medicine facts from web runtime semantics, hold unsupported stamina', () => {
  const c=buildCatalog({sources,manifest,generatedAt:time});
  assert.equal(c.entries.length,1);
  assert.deepEqual(c.entries[0].facts,[{label:'Hồi sinh lực tối đa mỗi lần dùng',value:100,unit:'điểm'}]);
  assert.equal(c.review.length,1);
  assert.equal(c.review[0].sourceId,'potion:16');
});
test('version stable across build time and key ordering, changes with data', () => {
  const a=buildCatalog({sources,manifest,generatedAt:time});
  const b=buildCatalog({sources,manifest,generatedAt:'2026-11-15T00:00:00Z'});
  assert.equal(a.dataVersion,b.dataVersion);
  const reversed={heal:sources.heal,medicines:sources.medicines};
  assert.equal(a.dataVersion,buildCatalog({sources:reversed,manifest,generatedAt:time}).dataVersion);
  const changed=structuredClone(sources);changed.heal.heal['potion:1'].hp=[20,10];
  assert.notEqual(a.dataVersion,buildCatalog({sources:changed,manifest,generatedAt:time}).dataVersion);
});
test('fail closed on malformed heal and changed or missing source', () => {
  const bad=structuredClone(sources);bad.heal.heal['potion:1'].hp=[-1,10];
  assert.throws(()=>buildCatalog({sources:bad,manifest,generatedAt:time}),/heal/);
  assert.throws(()=>verifySources(manifest,new Map()),/missing/);
  const files=new Map(REQUIRED_SOURCES.map(path=>[path,'new content']));
  assert.throws(()=>verifySources(manifest,files),/changed/);
});
test('require every runtime dependency once; verified catalogs need provenance',()=>{
  const files=new Map(REQUIRED_SOURCES.map(path=>[path,'source']));
  const valid={sources:REQUIRED_SOURCES.map(path=>({path,sha256:hash('source')}))};
  verifySources(valid,files);
  assert.throws(()=>verifySources({sources:valid.sources.slice(0,-1)},files),/missing/);
  assert.throws(()=>verifySources({sources:[...valid.sources,valid.sources[0]]},files),/duplicate/);
  const c=catalog();c.sourceManifest=[];assert.equal(validateCatalog(c).ok,false);
});
test('reject malformed source maps and retain missing effects for review',()=>{
  const bad=structuredClone(sources);bad.heal.heal=[];
  assert.throws(()=>buildCatalog({sources:bad,manifest,generatedAt:time}),/source/);
  const missing=structuredClone(sources);delete missing.heal.heal['potion:1'];
  const result=buildCatalog({sources:missing,manifest,generatedAt:time});
  assert.equal(result.review.find(e=>e.sourceId==='potion:1').reason,'Chưa có dữ liệu hồi phục từ máy chủ');
});
test('CLI rejects a changed source without replacing the verified artifact',()=>{
  const root=mkdtempSync(join(tmpdir(),'wiki-build-'));
  try {
    for(const path of ['tools/wiki','backend/src/wiki','assets/data'])mkdirSync(join(root,path),{recursive:true});
    for(const path of ['tools/wiki/build-catalog.mjs','tools/wiki/adapters.mjs','tools/wiki/game-adapters.mjs','backend/src/wiki/schema.js'])copyFileSync(new URL('../../'+path,import.meta.url),join(root,path));
    const content=new Map([['assets/data/thuoc.json',JSON.stringify(sources.medicines)],['backend/src/thuoc-heal.json',JSON.stringify(sources.heal)],['backend/src/drink.js','verified runtime fixture']]);
    for(const [path,value] of content)writeFileSync(join(root,path),value);
    const verified={...manifest,sources:[...content].map(([path,value])=>({path,sha256:hash(value)}))};
    writeFileSync(join(root,'tools/wiki/source-manifest.json'),JSON.stringify(verified));
    const run=()=>spawnSync(process.execPath,['tools/wiki/build-catalog.mjs'],{cwd:root,env:{...process.env,WIKI_SOURCE_ROOT:root},encoding:'utf8'});
    assert.equal(run().status,0);
    const target=join(root,'backend/src/wiki/catalog.generated.json'),before=readFileSync(target,'utf8');
    writeFileSync(join(root,'backend/src/drink.js'),'unverified new formula');
    const rejected=run();assert.notEqual(rejected.status,0);assert.match(rejected.stderr,/changed source/);
    assert.equal(readFileSync(target,'utf8'),before);
  } finally { rmSync(root,{recursive:true,force:true}); }
});
