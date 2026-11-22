import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
import {dungVatPham} from '../src/vat-dung.js';
import {diemKyNang} from '../src/luyen.js';
// Dai Thanh Bi Kip sets a (LUYEN) skill to level 20. A level-90 character is below lvl-req+1 for it, so the
// autosave validator in PUT /api/nv flagged every legitimate reader with a false 'nv-so-ao' alert unless the
// level is recorded in skMin (as class entry / books / Son Nhap do for their free levels).
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};
const jar={};
async function call(who,path,body,method='POST'){const r=await worker.fetch(new Request('https://test'+path,{method,headers:{'content-type':'application/json',Cookie:jar[who]||''},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))jar[who]=r.headers.get('set-cookie').split(';')[0];return {status:r.status,j:await r.json().catch(()=>null)};}
const base=()=>({name:'',series:0,sex:'m',lvl:90,exp:0,gold:0,fac:0,attr:{str:0,dex:0,vit:0,eng:0},bag:[],equip:{},skills:{318:5,319:1},skMin:{319:1},srv:{}});
async function saved(name,hero){
  await call(name,'/api/dang-ky',{ten:name,mk:'secret123'});
  hero.name=name.toUpperCase();
  await call(name,'/api/nv/0',{hero});
  const put=await call(name,'/api/nv/0',{hero},'PUT');assert.equal(put.status,200,JSON.stringify(put.j));
  return (await db.prepare("SELECT count(*) n FROM canh_bao WHERE ten=? AND loai='nv-so-ao'").bind(name).first()).n;
}
// characterisation: a level-20 LUYEN skill without skMin on a level-90 character is flagged by the validator
assert.equal(await saved('dt_control',{...base(),skills:{318:20,319:1}}),1,'validator flags an unexplained level 20');
// the item path now records the free level, so the same character is accepted
const h=base(),book={k:'ms:2424',n:1,u:1};
const r=dungVatPham(h,book,{chon:318});assert.ok(!r.loi,JSON.stringify(r));
assert.equal(h.skills['318'],20);assert.equal(h.skMin['318'],20,'item level recorded in skMin');
assert.equal(h.skMin['319'],1,'other skMin entries are preserved');
assert.equal(diemKyNang(h).dung,0,'LUYEN skills never cost skill points (unchanged)');
assert.equal(await saved('dt_book',h),0,'no false alert after reading the book');
// reading again never lowers skMin
dungVatPham(h,book,{chon:319});assert.equal(h.skMin['318'],20);
console.log('dai-thanh-skmin checks passed');
