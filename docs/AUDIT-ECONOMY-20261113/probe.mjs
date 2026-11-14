// Local-only characterization probes. PASS means the reported defect reproduced.
// Run from workspace: node --import "./WEB VERSION/backend/test/register.mjs" "./WEB VERSION/docs/AUDIT-ECONOMY-20261113/probe.mjs"
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { choTroi } from '../../backend/src/api/cho.js';
import { doVat } from '../../backend/src/api/do.js';
import { giaoDich } from '../../backend/src/api/giaodich.js';
import { chayCoThu } from '../../backend/src/nguyentu.js';
import { Phong } from '../../backend/src/phong/index.js';
import { maQua } from '../../backend/src/api/maqua.js';
import { nhip } from '../../backend/src/api/nhip.js';
import {issueNpcOperation} from '../../backend/src/npc-operation.js';
const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../../backend/schema.sql', import.meta.url), 'utf8'));
// Strict SQLite: no schema healing. Production damBaoBang may execute its own DDL.
let conflict = false;
const statement = (query, values = []) => ({
  bind: (...args) => statement(query, args),
  first: async () => sql.prepare(query).get(...values) || null,
  all: async () => ({ results: sql.prepare(query).all(...values) }),
  run: async () => {
    if (conflict && query.startsWith('UPDATE characters SET data = ?') && query.includes('AND ver = ?')) {
      conflict = false; // Inject one competing successful writer, without changing the item.
      sql.prepare('UPDATE characters SET ver=ver+1 WHERE user_id=?').run(values[1]);
    }
    return { meta: { changes: Number(sql.prepare(query).run(...values).changes) } };
  },
});
const DB = { prepare: statement, batch: async list => {
  sql.exec('BEGIN');
  try { const result = []; for (const q of list) result.push(await q.run()); sql.exec('COMMIT'); return result; }
  catch (e) { sql.exec('ROLLBACK'); throw e; }
}};
let room;
const env = { DB, SESSION_KEY:'isolated-economy-probe',PHONG: { idFromName: n => n, get: () => ({ fetch: (url, init) => room.fetch(new Request(url, init)) }) } };
const reset = () => {
  sql.exec('DELETE FROM cho; DELETE FROM giao_dich; DELETE FROM characters; DELETE FROM users;');
  for (const id of [1, 2]) sql.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(?,?,?,?)').run(id, 'audit'+id, 'fixture', 'fixture');
  room = new Phong({}, env); conflict = false;
};
const put = (uid, bag = []) => sql.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').run(uid, JSON.stringify({name:'audit'+uid,lvl:1,gold:10000,bag,equip:{}}));
const hero = uid => JSON.parse(sql.prepare('SELECT data FROM characters WHERE user_id=?').get(uid).data);
const call = async (handler, uid, body) => {
  if(handler===choTroi&&['dinhGia','mua','thuHoi'].includes(body.viec)&&!body.npcToken){const row=sql.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=0').get(uid);const op=await issueNpcOperation(row,'market',env.SESSION_KEY,JSON.parse(row.data));body={...body,cid:op.cid,npcToken:op.token};}
  if (handler === giaoDich) {
    const current = sql.prepare('SELECT * FROM giao_dich WHERE a_user=? OR b_user=? ORDER BY id DESC LIMIT 1').get(uid,uid);
    body = { id: current?.id, rev: current?.rev ?? 0, ...body };
  }
  const response = await chayCoThu({env,nd:{id:uid,ten:'audit'+uid},request:new Request('https://audit.invalid/local',{method:'POST',body:JSON.stringify({o:0,...body})})}, handler);
  return { status: response.status, body: await response.json() };
};
const listing = (u, k) => Number(sql.prepare('INSERT INTO cho(user_id,ten,u,n,k,gia) VALUES(2,?,?,?,?,100)').run('audit2',u,1,k).lastInsertRowid);
let failures = 0;
async function test(name, fn) { reset(); try { await fn(); console.log('REPRODUCED '+name); } catch(e) { failures++; console.error('PROBE FAILED '+name+': '+e.stack); } }
await test('FIXED E01 market keeps distinct items and allocates receiver ID', async () => {
  put(1,[{u:1000000,n:1,k:'ms:206'}]); put(2);
  const id=listing(1000000,'ms:1502'); const r=await call(choTroi,1,{viec:'mua',id});
  assert.equal(r.status,200); assert.equal(hero(1).bag.length,2);
  assert.equal(hero(1).bag.find(x=>x.k==='ms:206').n,1);
  assert.equal(hero(1).bag.find(x=>x.k==='ms:1502').n,1);
  assert.equal(new Set(hero(1).bag.map(x=>x.u)).size,2);
  console.log(JSON.stringify({paid:10000-hero(1).gold,received:hero(1).bag}));
});
await test('FIXED E02 full market bag preserves money and listing', async () => {
  put(1,Array.from({length:120},(_,i)=>({u:i+1,n:1,k:'fixture:'+i}))); put(2);
  const id=listing(2000000,'ms:1502'); const r=await call(choTroi,1,{viec:'mua',id});
  assert.equal(r.status,409); assert.equal(hero(1).bag.length,120); assert.ok(!hero(1).bag.some(x=>x.k==='ms:1502')); assert.equal(hero(1).gold,10000);
  assert.equal(sql.prepare('SELECT count(*) n FROM cho').get().n,1);
});
await test('FIXED E03 listing and withdrawing preserves equipment attributes', async () => {
  put(1,[{u:1000000,n:1,k:'armor:1',d:[['life',50]],m:90}]); put(2);
  assert.equal((await call(choTroi,1,{viec:'dinhGia',u:1000000,n:1,gia:100})).status,200);
  const id=sql.prepare('SELECT id FROM cho').get().id;
  assert.equal((await call(choTroi,1,{viec:'thuHoi',id})).status,200);
  assert.deepEqual(hero(1).bag[0].d,[['life',50]]); assert.equal(hero(1).bag[0].m,90);
});
await test('FIXED E04 optimistic retry publishes exactly one durable drop', async () => {
  put(1,[{u:1000000,n:1,k:'ms:206'}]); conflict=true;
  const r=await call(doVat,1,{act:'vut',u:1000000,z:2,x:10,y:10});
  assert.equal(r.status,200); assert.equal(hero(1).bag.length,0);
  assert.equal(sql.prepare('SELECT count(*) n FROM ground_items').get().n,1);
  put(2);
  const g=sql.prepare('SELECT id FROM ground_items').get().id;
  conflict=true;
  assert.equal((await call(nhip,2,{s:{z:2,x:10,y:10},nhat:[g,g]})).status,200);
  assert.equal(hero(2).bag.length,1); assert.equal(hero(2).bag[0].n,1);
  assert.equal(sql.prepare('SELECT count(*) n FROM ground_items').get().n,0);
  await call(nhip,2,{s:{z:2},nhat:[g]}); assert.equal(hero(2).bag[0].n,1);
});
await test('FIXED E05 rejected zone preserves item', async () => {
  put(1,[{u:1000000,n:1,k:'ms:206'}]);
  const r=await call(doVat,1,{act:'vut',u:1000000,z:0});
  assert.equal(r.status,409); assert.equal(hero(1).bag.length,1);
});
await test('FIXED E06 confirmation requires both locks', async () => {
  put(1);put(2);
  await call(giaoDich,1,{viec:'mo',ten:'audit2'});
  await call(giaoDich,1,{viec:'tien',n:100});
  const g=sql.prepare('SELECT * FROM giao_dich').get(); assert.equal(g.a_khoa,0); assert.equal(g.b_khoa,0);
  assert.equal((await call(giaoDich,1,{viec:'xn'})).status,409);
  const r=await call(giaoDich,2,{viec:'xn'});
  assert.equal(r.status,409);assert.equal(hero(1).gold,9900);assert.equal(hero(2).gold,10000);
});
await test('FIXED E07 gift conflict retries without consuming reward', async () => {
  put(1);
  sql.prepare("INSERT INTO ma_qua(ma,toi_da,da_dung,tien,xu) VALUES('AUDIT_ONLY',1,0,500,0)").run();
  conflict=true;
  const r=await call(maQua,1,{ma:'AUDIT_ONLY'});
  assert.equal(r.status,200); assert.equal(hero(1).gold,10500);
  assert.equal(sql.prepare("SELECT da_dung FROM ma_qua WHERE ma='AUDIT_ONLY'").get().da_dung,1);
  assert.equal(sql.prepare("SELECT count(*) n FROM ma_qua_dung WHERE ma='AUDIT_ONLY'").get().n,1);
  assert.equal((await call(maQua,1,{ma:'AUDIT_ONLY'})).status,409);
  assert.equal(hero(1).gold,10500);
});
await test('gift full inventory preserves quota, marker and money', async () => {
  put(1,Array.from({length:60},(_,i)=>({u:i+1,n:1,k:'fixture:'+i,x:i%6,y:Math.floor(i/6)})));
  sql.prepare("INSERT INTO ma_qua(ma,toi_da,da_dung,tien,xu) VALUES('FULL_ONLY',1,0,500,0)").run();
  sql.prepare("INSERT INTO ma_qua_ct(ma,mon) VALUES('FULL_ONLY',?)").run(JSON.stringify([{k:'ms:206',n:1}]));
  assert.equal((await call(maQua,1,{ma:'FULL_ONLY'})).status,409);
  assert.equal(hero(1).gold,10000);
  assert.equal(sql.prepare("SELECT da_dung FROM ma_qua WHERE ma='FULL_ONLY'").get().da_dung,0);
  assert.equal(sql.prepare("SELECT count(*) n FROM ma_qua_dung WHERE ma='FULL_ONLY'").get().n,0);
});
await test('FIXED E08 missing seller character prevents sale', async () => {
  put(1); // seller account exists, last character was deleted after listing
  const id=listing(2000000,'ms:1502');
  const r=await call(choTroi,1,{viec:'mua',id});
  assert.equal(r.status,409);assert.equal(hero(1).gold,10000);
  assert.equal(sql.prepare('SELECT count(*) n FROM characters WHERE user_id=2').get().n,0);
  assert.equal(sql.prepare('SELECT count(*) n FROM cho').get().n,1);
});
await test('E09 legacy kill claim earns EXP without hit evidence', async () => {
  put(1);
  sql.prepare("UPDATE characters SET data=json_set(data,'$.lvl',30)").run();
  const r=await call(nhip,1,{s:{z:19,x:100,y:100},k:[[19,11,1,0,0,100,100]]});
  assert.equal(r.status,200,JSON.stringify(r.body));
  assert.ok(hero(1).exp>0 || hero(1).lvl>30,JSON.stringify(r.body));
  console.log(JSON.stringify({exp:hero(1).exp,lvl:hero(1).lvl,hitEvidence:false}));
});
sql.close(); process.exit(failures?1:0);
