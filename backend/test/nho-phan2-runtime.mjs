// Fix-nho phần 2 (17/11/2026): Thần Hành Phù qua Worker thật (/api/travel kind "thanhanh") — không hết hạn, không trừ phù.
//   AUDIT_TOOL_MODULES=<node_modules có miniflare + esbuild> node --import ./backend/test/register.mjs backend/test/nho-phan2-runtime.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {movementLanding} from '../src/movement-terrain.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),catalog=JSON.parse(readFileSync(join(root,'backend/src/travel-catalog.json'),'utf8'));
assert.ok(process.env.AUDIT_TOOL_MODULES,'Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_th.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',logLevel:'silent'});
const mf=new Miniflare({modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'than-hanh'},durableObjects:{PHONG:{className:'Phong',useSQLite:true},PVE_WORLDS:{className:'PveWorld',useSQLite:true}},bindings:{REALM_COMPAT:'1',SESSION_KEY:'th-secret',SESSION_TTL:'604800'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}});
let cookie='',pass=0;const ok=m=>{pass++;console.log('PASS',m);};
const call=async(path,body)=>{const r=await mf.dispatchFetch('https://th.test'+path,{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});const t=await r.text();let j;try{j=JSON.parse(t);}catch{j=t;}return{status:r.status,cookie:r.headers.get('Set-Cookie'),j};};
const ride=body=>call('/api/travel',{o:0,...body});
try{
  const db=await mf.getD1Database('DB'),schema=new DatabaseSync(':memory:');
  for(const p of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,p),'utf8'));
  for(const r of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END").all())await db.prepare(r.sql).run();
  // Công tắc mặc định tắt (congtac.js MAC_DINH_TAT): bật tân thủ trước khi gọi API.
  await db.prepare('CREATE TABLE IF NOT EXISTS cau_hinh (khoa TEXT PRIMARY KEY, gia TEXT)').run();
  await db.prepare("INSERT INTO cau_hinh(khoa,gia) VALUES('cong_tac',?) ON CONFLICT(khoa) DO UPDATE SET gia=excluded.gia").bind('{"tan-thu":true}').run();
  const reg=await call('/api/dang-ky',{ten:'thanhanh',mk:'local-password-123'});assert.equal(reg.status,200);cookie=reg.cookie.split(';')[0];
  const write=h=>db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data').bind(JSON.stringify(h)).run();
  const read=async()=>{const row=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').first();return{...row,hero:JSON.parse(row.data)};};
  const reset=async(z,{lvl=60,bag=[{u:7,k:'ms:1266',n:1}]}={})=>{
    const provider=catalog.zones[z].providers[0],p=provider?movementLanding(z,provider.x,provider.y):{z,x:catalog.zones[z].at[0],y:catalog.zones[z].at[1]};
    await write({name:'ThanHanh',lvl,gold:0,bag,viTri:p,srv:{vt:{...p,t:Date.now(),credit:0},mau:{hp:100,mp:50,t:Date.now()}}});
    const opened=await call('/api/drink-stream',{o:0});assert.equal(opened.status,200);const row=await read();return{cid:row.id,stream:opened.j.drinks.stream,seq:1,from:z,epoch:row.hero.srv.travelEpoch??0};
  };
  // 1) từ bãi luyện công về thành, phù không bị trừ, dùng lại được
  let intent=await reset(319),req={kind:'thanhanh',z:37,u:7,intent};
  assert.equal((await ride(req)).status,200);let row=await read();
  assert.equal(row.hero.viTri.z,37);assert.equal(row.hero.bag[0].n,1,'phù không bị trừ');assert.equal(row.hero.srv.portal,undefined,'không ghi điểm cũ của Thổ Địa Phù');ok('Thần Hành Phù: bãi luyện công → thành, phù còn nguyên');
  assert.equal((await ride({...req,intent:{...intent,seq:2,from:37,epoch:row.hero.srv.travelEpoch}})).status,403);ok('đã ở đúng nơi đến → từ chối');
  // 2) từ thành tới bãi luyện công khác (không cần ở bãi)
  const toFarm=Object.entries(catalog.zones).find(([id,e])=>['chính','phụ'].includes(e.kind)&&e.minLevel<=60&&Number(id)!==319);
  intent=await reset(37);assert.equal((await ride({kind:'thanhanh',z:Number(toFarm[0]),u:7,intent})).status,200);row=await read();assert.equal(row.hero.viTri.z,Number(toFarm[0]));assert.equal(row.hero.bag[0].n,1);ok('Thần Hành Phù: thành → bãi luyện công '+toFarm[0]);
  // 3) chặn
  intent=await reset(37,{bag:[]});assert.equal((await ride({kind:'thanhanh',z:319,u:7,intent})).status,403);ok('không có phù → 403');
  intent=await reset(37,{bag:[{u:7,k:'townportal:1',n:3}]});assert.equal((await ride({kind:'thanhanh',z:319,u:7,intent})).status,403);ok('Thổ Địa Phù không thay được Thần Hành Phù');
  intent=await reset(37,{lvl:4});assert.equal((await ride({kind:'thanhanh',z:11,u:7,intent})).status,403);ok('cấp 4 → 403 (server1: cấp ≥ 5)');
  intent=await reset(37);assert.equal((await ride({kind:'thanhanh',z:catalog.signup.z,u:7,intent})).status,403);ok('không đi thẳng tới bãi ghi danh Tống Kim');
  intent=await reset(37);assert.equal((await ride({kind:'thanhanh',z:999999,u:7,intent})).status,403);ok('nơi không có trong danh mục → 403');
  intent=await reset(37,{lvl:5});const far=Object.entries(catalog.zones).find(([,e])=>e.minLevel>40);assert.equal((await ride({kind:'thanhanh',z:Number(far[0]),u:7,intent})).status,403);ok('chưa đủ cấp vào bãi → 403');
  // 4) dùng phù trong túi (/api/do act dung): menu 3 mục, không trừ phù; đặt điểm hồi sinh chỉ ở thành/thôn
  await reset(37);let r=await call('/api/do',{o:0,act:'dung',u:7,k:'ms:1266'});assert.equal(r.status,200,JSON.stringify(r.j));
  assert.deepEqual(r.j.menu.muc.map(m=>m[0]),['thanh','luyen','hoisinh']);assert.equal((await read()).hero.bag[0].n,1);ok('dùng Thần Hành Phù → menu 3 mục (đã ẩn 2 mục Boss Hoàng Kim), không trừ phù');
  r=await call('/api/do',{o:0,act:'dung',u:7,k:'ms:1266',chon:'thanh'});assert.ok(r.j.di.ds.includes(37)&&!r.j.di.ds.includes(catalog.signup.z)&&r.j.di.loai==='thanh');
  r=await call('/api/do',{o:0,act:'dung',u:7,k:'ms:1266',chon:'luyen'});const farms=Object.entries(catalog.zones).filter(([,e])=>['chính','phụ'].includes(e.kind));assert.equal(r.j.di.ds.length,farms.length);assert.equal(farms.length,38);ok('danh sách: thành/thôn (không có bãi ghi danh) và đúng 38 bãi luyện công');
  r=await call('/api/do',{o:0,act:'dung',u:7,k:'ms:1266',chon:'hoisinh'});assert.equal(r.status,200,JSON.stringify(r.j));let hh=(await read()).hero;assert.equal(hh.revival.map,37);assert.ok(Number.isInteger(hh.revival.id));assert.equal(hh.bag[0].n,1);ok('đặt điểm hồi sinh ở thành 37 → hero.revival của rương gần nhất');
  await reset(319);r=await call('/api/do',{o:0,act:'dung',u:7,k:'ms:1266',chon:'hoisinh'});assert.equal(r.status,409);assert.match(r.j.loi,/thành thị/);ok('ở bãi luyện công không đặt được điểm hồi sinh');
  await reset(37,{lvl:4});r=await call('/api/do',{o:0,act:'dung',u:7,k:'ms:1266'});assert.equal(r.status,409);assert.match(r.j.loi,/cấp 5/);ok('cấp 4 dùng phù → báo cần cấp 5');
  // 5) Thần Tiên Tỷ Tỷ phần 2: Túi hồi + Thần Hành Phù, cờ riêng, nhân vật đã nhận phần 1 vẫn nhận
  { const p=movementLanding(53,catalog.zones[53].at[0],catalog.zones[53].at[1]);
    await write({name:'TanThu2',lvl:10,bag:[],fac:0,viTri:p,srv:{vt:{...p,t:Date.now(),credit:0},mau:{hp:100,mp:50,t:Date.now()},tanThu:1}});
    r=await call('/api/tan-thu',{o:0,viec:'mo'});assert.equal(r.status,200);assert.equal(r.j.da,true);assert.equal(r.j.da2,false);
    r=await call('/api/tan-thu',{o:0,viec:'nhan2'});assert.equal(r.status,200,JSON.stringify(r.j));hh=(await read()).hero;assert.deepEqual(hh.bag.map(b=>b.k).sort(),['ms:1266','ms:5131']);assert.equal(hh.srv.tanThu2,1);
    r=await call('/api/tan-thu',{o:0,viec:'nhan2'});assert.equal(r.status,409);assert.equal((await read()).hero.bag.length,2);ok('nhận Túi hồi + Thần Hành Phù một lần; nhân vật đã nhận phần 1 vẫn nhận được');
    await write({name:'Day',lvl:10,bag:Array.from({length:60},(_,i)=>({u:100+i,k:'ms:71',n:1})),fac:0,viTri:p,srv:{vt:{...p,t:Date.now(),credit:0},mau:{hp:100,mp:50,t:Date.now()}}});
    r=await call('/api/tan-thu',{o:0,viec:'nhan2'});assert.equal(r.status,409);hh=(await read()).hero;assert.ok(!hh.srv.tanThu2);ok('túi đầy → từ chối, không đánh dấu đã nhận'); }
  console.log(`\n${pass} PASS`);
}finally{await mf.dispose();}
