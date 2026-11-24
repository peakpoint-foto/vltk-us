import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
import fs from 'node:fs';
const source=JSON.parse(fs.readFileSync(new URL('../../assets/data/da-tau.json',import.meta.url))),delivery=JSON.parse(fs.readFileSync(new URL('../src/da-tau-delivery.json',import.meta.url)));
assert.deepEqual(delivery.items,Object.fromEntries(source.nv[1].map(q=>[q.id,{k:q.k,s:q.s}])));
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
const RealDate=Date;let relogio=Date.UTC(2026,10,29,23,59,59,999),dem=0,dangDung=null;
function batDongHo(now){
  if(dem&&dangDung!==now)throw new Error('đồng hồ giả đang chạy ở mốc khác');
  if(!dem){dangDung=now;globalThis.Date=new Proxy(RealDate,{construct(t,a){return a.length?Reflect.construct(t,a):new t(now);},get(t,p){return p==='now'?()=>now:Reflect.get(t,p,t);}});}
  dem++;
  return ()=>{if(--dem===0){globalThis.Date=RealDate;dangDung=null;}};
}
async function call(path,body,now=relogio){const tat=batDongHo(now);try{const r=await worker.fetch(new Request('https://test'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,j:await r.json()};}finally{tat();}}
await call('/api/dang-ky',{ten:'da_tau_test',mk:'secret123'});await call('/api/nv/0',{hero:{name:'DatauTest',series:0,sex:'m'}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten = ?').bind('da_tau_test').first()).id;
const open=await call('/api/da-tau',{o:0,viec:'mo'});assert.equal(open.status,200);assert.ok(open.j.goiY.length>0);assert.ok(open.j.goiY.every(q=>q.loai===1));
const pick=open.j.goiY[0];
assert.equal((await call('/api/da-tau',{o:-1,viec:'mo'})).status,400);
assert.equal((await call('/api/da-tau',{o:0,viec:'nhan',id:99999,loai:1,link:1})).status,400);
assert.equal((await call('/api/da-tau',{o:0,viec:'nhan',id:pick.id,loai:1,link:20})).status,409);
const got=await call('/api/da-tau',{o:0,viec:'nhan',id:pick.id,loai:1,link:pick.link,ten:'FAKE'});assert.equal(got.status,200);assert.equal(got.j.ds[0].ten,pick.ten);
const id=got.j.ds[0].id;
assert.equal((await call('/api/da-tau',{o:0,viec:'tra',khoa:id})).status,409,'no free reward without required item');
const second=open.j.goiY.find(q=>q.id!==pick.id);if(second)assert.equal((await call('/api/da-tau',{o:0,viec:'nhan',id:second.id,loai:1,link:second.link})).status,409);
const hero=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = 0').bind(uid).first()).data);hero.bag=[{k:pick.ten,s:(pick.s+1)%5,u:1,n:1}];hero.equip={weapon:{k:'meleeweapon:1',u:1000005,n:1}};hero.ruong=[{k:'potion:1',u:1000006,n:1}];await db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(hero),uid).run();
assert.equal((await call('/api/da-tau',{o:0,viec:'tra',khoa:id})).status,409,'same item with wrong source series cannot be delivered');hero.bag[0].s=pick.s;
await db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(hero),uid).run();
const full={...hero,bag:[...hero.bag,...Array.from({length:117},(_,i)=>({k:'potion:1',u:100+i,n:1}))]};
await db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(full),uid).run();
assert.equal((await call('/api/da-tau',{o:0,viec:'tra',khoa:id})).status,409);
assert.equal((await db.prepare('SELECT trang_thai FROM da_tau WHERE id=?').bind(id).first()).trang_thai,1);
await db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(hero),uid).run();
await db.prepare("CREATE TRIGGER da_tau_test_abort BEFORE INSERT ON da_tau_thuong BEGIN SELECT RAISE(ABORT,'test-reward-log-failed'); END").run();
assert.equal((await call('/api/da-tau',{o:0,viec:'tra',khoa:id})).status,500);
assert.equal((await db.prepare('SELECT trang_thai FROM da_tau WHERE id=?').bind(id).first()).trang_thai,1);
const afterFailure=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data);assert.ok(afterFailure.bag.some(b=>b.k===pick.ten));
await db.prepare('DROP TRIGGER da_tau_test_abort').run();
const raced=await Promise.all([call('/api/da-tau',{o:0,viec:'tra',khoa:id}),call('/api/da-tau',{o:0,viec:'tra',khoa:id})]);assert.deepEqual(raced.map(r=>r.status).sort(),[200,409]);
assert.equal((await call('/api/da-tau',{o:0,viec:'tra',khoa:id})).status,409);
const saved=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = 0').bind(uid).first()).data);assert.ok(!saved.bag.some(b=>b.k===pick.ten));
assert.ok(saved.bag.every(b=>b.u>1000006&&/^ms:/.test(b.k)),'native reward keys and inventory-wide identity');
saved.tl={ngay:new RealDate(relogio).toISOString().slice(0,10),dt:1};await db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(saved),uid).run();
const automated=await call('/api/tu-lam',{o:0,viec:'dt'});assert.equal(automated.status,200);assert.equal(automated.j.nvDt.loai,1);
const autoId=automated.j.nvDt.khoa;
await call('/api/nv/1',{hero:{name:'DatauSecond',series:0,sex:'m'}});
assert.equal((await call('/api/da-tau',{o:1,viec:'huy',khoa:autoId})).status,409);
assert.equal((await call('/api/da-tau',{o:1,viec:'tra',khoa:autoId})).status,409);
assert.equal((await db.prepare('SELECT trang_thai FROM da_tau WHERE id=?').bind(autoId).first()).trang_thai,1);
await call('/api/da-tau',{o:0,viec:'huy',khoa:autoId});
assert.equal((await call('/api/da-tau',{o:0,viec:'tra',khoa:autoId})).status,409);
const today=new RealDate(relogio).toISOString().slice(0,10);
for(let i=0;i<48;i++)await db.prepare('INSERT INTO da_tau(user_id,slot,id_nv,loai,ten,link,ngay,trang_thai) VALUES(?,0,?,1,?,1,?,3)').bind(uid,90000+i,'canceled',today).run();
assert.equal((await call('/api/tu-lam',{o:0,viec:'dt'})).j.tiep,'het');
const later=await call('/api/da-tau',{o:0,viec:'mo'}),next=later.j.goiY[0];
assert.equal((await call('/api/da-tau',{o:0,viec:'nhan',id:next.id,loai:1,link:next.link})).status,409,'canceled rows count toward daily cap');
// Rà soát S4-16/S4-17: tuần Dã Tẩu theo giờ VN (thứ hai 00:00 UTC+7 = Chủ nhật 17:00:00 UTC), vòng thưởng tối đa 10 món/tuần, mốc 100.
const NOW=Date.UTC(2026,10,29,20,0,0);
async function voiDongHo(now,fn){const truoc=relogio;relogio=now;try{return await fn();}finally{relogio=truoc;}}
await voiDongHo(NOW,async()=>{
await call('/api/dang-ky',{ten:'datau_rs',mk:'secret123'});
await call('/api/nv/0',{hero:{name:'DatauRsA',series:0,sex:'m'}});
await call('/api/nv/1',{hero:{name:'DatauRsB',series:0,sex:'m'}});
});
const uidRs=(await db.prepare('SELECT id FROM users WHERE ten = ?').bind('datau_rs').first()).id;
// Thứ hai 30/11/2026 03:00 giờ VN = Chủ nhật 29/11/2026 20:00 UTC; tuần VN bắt đầu Chủ nhật 29/11 17:00:00 UTC.
let idNv=70000;
const seed=async(slot,n,traLuc)=>{for(let i=0;i<n;i++)await db.prepare("INSERT INTO da_tau(user_id,slot,id_nv,loai,ten,link,ngay,trang_thai,tra_luc) VALUES(?,?,?,1,'seed',1,'2000-01-01',2,?)").bind(uidRs,slot,idNv++,traLuc).run();};
const lamLai=async(slot)=>{for(const b of ['da_tau','da_tau_thuong'])await db.prepare('DELETE FROM '+b+' WHERE user_id=? AND slot=?').bind(uidRs,slot).run();};
async function traMot(slot,now=NOW){return voiDongHo(now,async()=>{
  const mo=await call('/api/da-tau',{o:slot,viec:'mo'});assert.equal(mo.status,200);
  const chon=mo.j.goiY[0];
  const nhan=await call('/api/da-tau',{o:slot,viec:'nhan',id:chon.id,loai:1,link:chon.link});assert.equal(nhan.status,200);
  const khoa=nhan.j.khoa;
  const h=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=?').bind(uidRs,slot).first()).data);
  h.bag=[{k:chon.ten,s:chon.s,u:1,n:1}];
  await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=?').bind(JSON.stringify(h),uidRs,slot).run();
  const r=await call('/api/da-tau',{o:slot,viec:'tra',khoa});r.khoa=khoa;return r;
});}
// (a) 1 dòng thuộc tuần trước (Chủ nhật 23:59:59 VN) + 9 dòng từ thứ hai 01:00 VN => nhiệm vụ này là thứ 10 trong tuần.
await seed(0,1,'2026-11-29 16:59:59');
await seed(0,9,'2026-11-29 18:00:00');
const ra=await traMot(0);assert.equal(ra.status,200);
assert.equal(ra.j.thuong.tuan,10,'ranh giới tuần là thứ hai 00:00 giờ VN, không lệch 7 giờ');
assert.ok(ra.j.thuong.vong&&ra.j.thuong.vong.so===10,'nhiệm vụ thứ 10 trong tuần nhận vòng thưởng');
// (b) 109 nhiệm vụ đã trả trong tuần => nhiệm vụ thứ 110 vượt bảng 10 vòng, không nhận lại món vòng cuối.
await seed(1,109,'2026-11-29 19:00:00');
const rb=await traMot(1);assert.equal(rb.status,200);
assert.equal(rb.j.thuong.tuan,110);
assert.equal(rb.j.thuong.vong,null,'vượt 100 nhiệm vụ/tuần không nhận thêm vòng thưởng');
assert.equal((await db.prepare('SELECT vong FROM da_tau_thuong WHERE user_id=? AND slot=1').bind(uidRs).first()).vong,null);
// (c) Nhiệm vụ thứ 100 vừa là mốc tổng (ms:71) vừa là vòng tuần thứ 10 (qk:489, món cuối bảng vòng).
const bagKeys=async(slot)=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=?').bind(uidRs,slot).first()).data).bag.map(b=>b.k);
const logRow=(slot)=>db.prepare('SELECT moc,vong FROM da_tau_thuong WHERE user_id=? AND slot=?').bind(uidRs,slot).first();
await lamLai(0);
await seed(0,99,'2026-11-29 18:00:00');
const rc=await traMot(0);assert.equal(rc.status,200);
assert.equal(rc.j.thuong.tong,100);assert.equal(rc.j.thuong.tuan,100);
assert.deepEqual(rc.j.thuong.moc,{moc:100,k:'ms:71',n:1});
assert.deepEqual(rc.j.thuong.vong,{so:100,k:'qk:489',n:1});
assert.deepEqual(await logRow(0),{moc:100,vong:100});
const cBag=await bagKeys(0);assert.ok(cBag.includes('ms:71')&&cBag.includes('qk:489'),'cả thưởng mốc và thưởng vòng vào hành trang');
// (d) Tổng 100 nhưng nằm ở tuần trước: nhận mốc, không nhận vòng (tuần mới chỉ là nhiệm vụ thứ 1).
await lamLai(0);
await seed(0,99,'2026-11-01 00:00:00');
const rd=await traMot(0);assert.equal(rd.status,200);
assert.equal(rd.j.thuong.tong,100);assert.equal(rd.j.thuong.tuan,1);
assert.deepEqual(rd.j.thuong.moc,{moc:100,k:'ms:71',n:1});assert.equal(rd.j.thuong.vong,null);
assert.deepEqual(await logRow(0),{moc:100,vong:null});
// (e) Lân cận mốc: tổng 99 và 101 không nhận thưởng mốc.
for(const [truoc,tong] of [[98,99],[100,101]]){
  await lamLai(0);await seed(0,truoc,'2026-11-01 00:00:00');
  const re=await traMot(0);assert.equal(re.status,200);assert.equal(re.j.thuong.tong,tong);assert.equal(re.j.thuong.moc,null,'chỉ đúng tổng 100 mới có thưởng mốc');
  assert.equal((await logRow(0)).moc,null);
}
// (f) Ranh giới tuần chính xác.
// f1: 16:59:59 UTC Chủ nhật (23:59:59 VN) vẫn thuộc tuần bắt đầu 22/11 17:00:00 UTC.
await lamLai(0);
await seed(0,4,'2026-11-22 16:59:59');await seed(0,3,'2026-11-22 17:00:00');await seed(0,2,'2026-11-29 16:59:59');
const f1=await traMot(0,Date.UTC(2026,10,29,16,59,59));assert.equal(f1.status,200);
assert.equal(f1.j.thuong.tuan,3+2+1,'17:00:00 UTC bắt đầu tuần (tính), 16:59:59 UTC trước đó (không tính)');
// f2: đúng 17:00:00 UTC Chủ nhật = thứ hai 00:00:00 VN: tuần mới, chỉ tính dòng từ mốc này trở đi.
await lamLai(0);
await seed(0,6,'2026-11-29 16:59:59');await seed(0,2,'2026-11-29 17:00:00');await seed(0,5,'2026-11-22 17:00:00');
const f2=await traMot(0,Date.UTC(2026,10,29,17,0,0));assert.equal(f2.status,200);
assert.equal(f2.j.thuong.tuan,2+1,'tại thứ hai 00:00 VN, dòng 16:59:59 UTC thuộc tuần trước');
// (g) Một mốc thời gian duy nhất: tra_luc và luc ghi đúng thời điểm đã dùng để tính tuần (không đọc đồng hồ SQL lần hai).
const traLucDe=(khoa)=>db.prepare('SELECT d.tra_luc AS tra_luc,t.luc AS luc FROM da_tau d JOIN da_tau_thuong t ON t.khoa=d.id WHERE d.id=?').bind(khoa).first();
await lamLai(0);
const g1=await traMot(0,Date.UTC(2026,10,29,16,59,59));assert.equal(g1.status,200);
assert.deepEqual(await traLucDe(g1.khoa),{tra_luc:'2026-11-29 16:59:59',luc:'2026-11-29 16:59:59'},'tra_luc theo cùng mốc thời gian với phép tính tuần');
assert.equal(g1.j.thuong.tuan,1);
// Dòng vừa ghi nằm trước ranh giới nên không bị tính vào tuần mới; nhiệm vụ kế ở đúng 17:00:00 UTC là thứ 1 của tuần mới.
const g2=await traMot(0,Date.UTC(2026,10,29,17,0,0));assert.equal(g2.status,200);
assert.equal(g2.j.thuong.tuan,1,'dòng ghi 16:59:59 UTC thuộc tuần trước');
assert.equal((await traLucDe(g2.khoa)).tra_luc,'2026-11-29 17:00:00');
// (h) Ranh giới ngày UTC: đồng hồ giả phủ cả Date.now lẫn new Date() không đối số, từng request; thời gian thật trôi qua không làm đổi ngày nhiệm vụ.
const TRUOC_NUA_DEM=Date.UTC(2026,10,29,23,59,59,999),SAU_NUA_DEM=Date.UTC(2026,10,30,0,0,0,0);
await lamLai(0);
const nhanTai=async(now)=>{
  const mo=await call('/api/da-tau',{o:0,viec:'mo'},now);assert.equal(mo.status,200);assert.ok(mo.j.goiY.length>0);
  const chon=mo.j.goiY[0];
  const nhan=await call('/api/da-tau',{o:0,viec:'nhan',id:chon.id,loai:1,link:chon.link},now);assert.equal(nhan.status,200);
  const h=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uidRs).first()).data);
  h.bag=[{k:chon.ten,s:chon.s,u:1,n:1}];
  await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uidRs).run();
  return nhan.j.khoa;
};
const khoaH1=await nhanTai(TRUOC_NUA_DEM);
assert.equal((await db.prepare('SELECT ngay FROM da_tau WHERE id=?').bind(khoaH1).first()).ngay,'2026-11-29');
await new Promise(r=>setTimeout(r,25));
assert.equal(Date,RealDate,'Date thật được khôi phục sau mỗi request');
assert.equal((await call('/api/da-tau',{o:0,viec:'tra',khoa:khoaH1},TRUOC_NUA_DEM)).status,200,'trả sau khi thời gian thật trôi qua vẫn cùng ngày giả');
const khoaH2=await nhanTai(TRUOC_NUA_DEM);
assert.equal((await call('/api/da-tau',{o:0,viec:'tra',khoa:khoaH2},SAU_NUA_DEM)).status,409,'đồng hồ giả qua 00:00:00 UTC đổi ngày nhiệm vụ');
assert.equal((await call('/api/da-tau',{o:0,viec:'tra',khoa:khoaH2},TRUOC_NUA_DEM)).status,200);
assert.equal(Date,RealDate);
console.log('Dã Tẩu API persisted source receiving, canonical names/links, one active, item requirement and replay checked');
