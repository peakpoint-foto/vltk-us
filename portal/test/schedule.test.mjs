import test from 'node:test';
import assert from 'node:assert/strict';
import {readSchedule,toPublicSchedule} from '../../backend/src/wiki/public-schedule.js';
import {dsLich} from '../../backend/src/lich.js';
import {lichHd} from '../../backend/src/api/lichhd.js';
import {HuongDan} from '../../src/game/huongdan.js';
const envFor=rows=>({DB:{prepare:()=>({all:async()=>({results:rows})})}});
const row=(extra={})=>({id:2,ten:'Tống Kim',kieu:'gio',gio:'20:30',bat:1,thu:'',...extra});

test('public/game adapters share exact starts without adding current seconds or declaring an open event',async()=>{
  const now=Date.parse('2026-11-14T13:30:45Z'),env=envFor([row()]),pub=await readSchedule(env,now),game=await dsLich(env,now);
  assert.equal(pub.items[0].nextStart,'2026-11-15T13:30:00.000Z');
  assert.equal(game.ds[0].toi,Date.parse(pub.items[0].nextStart));assert.equal(game.ds[0].dang,true);
});
test('weekday restrictions find the next matching day across UTC+7 midnight and a full week',async()=>{
  const now=Date.parse('2026-11-14T17:00:00Z'); // Sunday00:00 VN
  const sunday=await readSchedule(envFor([row({gio:'00:00',thu:'0'})]),now+1);
  assert.equal(sunday.items[0].nextStart,'2026-11-21T17:00:00.000Z');
  const monday=await readSchedule(envFor([row({gio:'00:00',thu:'1'})]),now);
  assert.equal(monday.items[0].nextStart,'2026-11-15T17:00:00.000Z');
});
test('normalize the hour-only/one-digit format accepted by the calendar editor and reject impossible times',async()=>{
  const result=await readSchedule(envFor([row({gio:'7, 7:05,07:05,24:00,12:60,23:59'})]),Date.parse('2026-11-14T00:00:00Z'));
  assert.equal(result.items[0].hours,'07:00,07:05,23:59');
});
test('disabled rows and malformed weekday restrictions cannot produce future starts',async()=>{
  for(const extra of [{bat:0},{thu:'8'},{thu:'1,broken'},{gio:'99:99'}]){
    const result=await readSchedule(envFor([row(extra)]));assert.equal(result.items[0].nextStart,null);
  }
});
test('game read returns actual client keys, arrays and source, without invented daily progress',async()=>{
  // lichHd đọc đồng hồ thật: giờ mở cố định 20:30 làm test đỏ mỗi tối lúc 20:30 (UTC+7, `dang` = true). Dùng giờ cách bây giờ 12 tiếng (UTC+7) để `dang` luôn false.
  const gio=String((new Date(Date.now()+7*3600e3).getUTCHours()+12)%24).padStart(2,'0')+':00';
  const r=await lichHd({env:envFor([row({gio})])}),body=await r.json();
  assert.equal(r.status,200);assert.equal(body.source,'configured');assert.equal(body.ds[0].id,2);assert.deepEqual(body.ds[0].gio,[gio]);assert.equal(body.ds[0].dang,false);
  const hd=Object.create(HuongDan.prototype);Object.assign(hd,{L:body,TC:{nhom:[]},lech:0});
  assert.doesNotThrow(()=>hd.chiTiet(2));assert.match(hd.chiTiet(2)[1],new RegExp(gio));
});
test('database failure is unavailable in both adapters and cannot become a plausible default',async()=>{
  const env={DB:{prepare:()=>{throw Error('private SQL and operator');}}};
  const pub=await readSchedule(env),game=await dsLich(env),r=await lichHd({env});
  assert.equal(pub.source,'unavailable');assert.equal(game.source,'unavailable');assert.deepEqual(game.ds,[]);assert.equal(r.status,503);assert.doesNotMatch(await r.text(),/private SQL|operator/);
});
test('empty readable calendar is labelled default, and public projection never exposes editor or internal fields',async()=>{
  const defaults=await readSchedule(envFor([]));assert.equal(defaults.source,'default');
  const schedule=await readSchedule(envFor([row({sua_ai:'private operator',mac_gio:'08:00',thu:'1,3'})]));
  const pub=toPublicSchedule({...schedule,privateProgress:'hidden'});
  assert.deepEqual(Object.keys(pub.items[0]).sort(),['enabled','guideUrl','hours','id','name','nextStart'].sort());
  assert.doesNotMatch(JSON.stringify(pub),/private operator|privateProgress|mac_gio|weekdays/);
});
