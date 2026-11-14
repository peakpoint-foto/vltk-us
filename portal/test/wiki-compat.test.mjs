import test from 'node:test';
import assert from 'node:assert/strict';
import legacy from '../../backend/src/tra-cuu.json';
import {wikiCatalog} from '../../backend/src/wiki/catalog.js';
import {toLegacyCatalog} from '../../backend/src/wiki/legacy.js';
import {traCuu} from '../../backend/src/api/tracuu.js';
import {readSchedule,toPublicSchedule} from '../../backend/src/wiki/public-schedule.js';

test('legacy adapter preserves every group and ID, updates verified facts without mutation',()=>{
  const medicineCatalog={...wikiCatalog,entries:wikiCatalog.entries.filter(e=>e.kind==='medicine')};
  const before=JSON.stringify(legacy), result=toLegacyCatalog(medicineCatalog,legacy);
  assert.deepEqual(result.nhom.map(g=>[g.id,g.muc.map(m=>m.id)]),legacy.nhom.map(g=>[g.id,g.muc.map(m=>m.id)]));
  assert.equal(JSON.stringify(legacy),before);
  assert.equal(result.luc,Date.parse(wikiCatalog.verifiedAt));
  const medicine=result.nhom.find(g=>g.id==='thuoc').muc[0];
  assert.match(medicine.noi.map(b=>b.p).join(' '),/100 điểm/);
  assert.deepEqual(result.nhom.find(g=>g.id==='quai'),legacy.nhom.find(g=>g.id==='quai'));
  assert.notEqual(result.v,legacy.v);
});
test('enabled game adapter honors conditional GET and defaults to old contract',async()=>{
  const request=new Request('https://test/api/tra-cuu');
  const enabled=await traCuu({request,env:{PORTAL_WIKI_SHARED_CLIENT_ENABLED:'1'}});
  const body=await enabled.json();assert.equal(body.luc,Date.parse(wikiCatalog.verifiedAt));
  assert.match(enabled.headers.get('cache-control'),/private.*no-store/);
  const hit=await traCuu({request:new Request(request,{headers:{'If-None-Match':enabled.headers.get('etag')}}),env:{PORTAL_WIKI_SHARED_CLIENT_ENABLED:'1'}});
  assert.equal(hit.status,304);assert.equal(await hit.text(),'');
  assert.match(hit.headers.get('cache-control'),/private.*no-store/);
  const old=await traCuu({request,env:{}});assert.deepEqual((await old.json()).nhom,legacy.nhom);
});
const envFor=rows=>({DB:{prepare:()=>({all:async()=>({results:rows})})}});
test('public schedule handles UTC+7 rollover, disabled and malformed hours',async()=>{
  const now=Date.parse('2026-11-14T16:59:30Z');
  const result=await readSchedule(envFor([{id:1,ten:'Hoạt động',gio:'00:00,25:00,12:60,12:00',bat:1},{id:2,ten:'Tắt',gio:'23:59',bat:0}]),now);
  assert.equal(result.source,'configured');assert.equal(result.items[0].nextStart,'2026-11-14T17:00:00.000Z');
  assert.equal(result.items[1].nextStart,null);
  assert.equal(result.items[0].hours,'00:00,12:00');
  assert.equal(Object.hasOwn(result.items[0],'dang'),false);
  assert.equal(toPublicSchedule({...result,privateProgress:'secret'}).privateProgress,undefined);
});
test('schedule distinguishes database failure from labelled defaults',async()=>{
  const now=Date.parse('2026-11-14T10:00:00Z');
  const failure=await readSchedule({DB:{prepare:()=>{throw new Error('private SQL');}}},now);
  assert.equal(failure.source,'unavailable');assert.deepEqual(failure.items,[]);
  assert.doesNotMatch(JSON.stringify(failure),/private SQL/);
  assert.equal((await readSchedule(envFor([]),now)).source,'default');
});
