import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { makeStrictDB } from './strict-db.mjs';
import { Phong } from '../src/phong/index.js';
import { nhip } from '../src/api/nhip.js';
import { tongKim } from '../src/api/tongkim.js';
import { hopNhat } from '../src/api/nv.js';
import { damBaoBang } from '../src/schema.js';
import { chayCoThu } from '../src/nguyentu.js';
const DB = makeStrictDB(fileURLToPath(new URL('../schema.sql', import.meta.url)));
let forwarded = [];
const env = {REALM_COMPAT:'1', DB, PHONG: { idFromName: n => n, get: id => ({ fetch: async (url, init) => {
  forwarded.push({ id, body: JSON.parse(init.body) });
  return Response.json({ online: 1 });
} }) } };
await damBaoBang(env);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'zoneuser','fixture','fixture')");
const hero = () => ({ name: 'ZoneHero', lvl: 75, exp: 0, gold: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 319, x: 10, y: 10 } });
const save = h => DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data').run(JSON.stringify(h));
const read = () => JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const call = (fn, body) => chayCoThu({ env, nd: { id: 1, ten: 'zoneuser' }, request: new Request('https://local.test', { method: 'POST', body: JSON.stringify(body) }) }, fn);
let failures = 0;
async function check(name, fn) {
  save(hero()); forwarded = [];
  try { await fn(); console.log('PASS', name); } catch(e) { failures++; console.error('FAIL', name, e.message); }
}
await check('pulse rejects unknown room IDs through every public zone alias', async () => {
  for(const fields of [{zone:99999},{s:{z:99999,x:100,y:100}},{s:{zone:99998,x:100,y:100}}]){
    const before=DB.raw.prepare('SELECT data,ver FROM characters WHERE user_id=1 AND slot=0').get();
    assert.equal((await call(nhip,{o:0,...fields})).status,400);
    assert.deepEqual(DB.raw.prepare('SELECT data,ver FROM characters WHERE user_id=1 AND slot=0').get(),before);
    assert.equal(forwarded.length,0);
  }
});
await check('WS cannot forge a zone or cross the transport room', async () => {
  const room = new Phong({}, env);
  room.vaoPhongTK = async () => { throw new Error('forged TK join'); };
  const sock = { uid: 1, roomZone: 319 };
  await room.vaoWS(sock, { o: 0, zone: 380 });
  assert.equal(sock.ten || '', '');
  assert.equal(room.nguoi.size, 0);
  const other = { uid: 1, roomZone: 0 };
  await room.vaoWS(other, { o: 0, zone: 319 });
  assert.equal(other.ten || '', '');
  const good = { uid: 1, roomZone: 319 };
  await room.vaoWS(good, { o: 0, zone: 319 });
  assert.equal(good.ten, 'ZoneHero');
  assert.equal(good.zone, 319);
});
await check('all pulse zone aliases reject private entry before state or DO changes', async () => {
  for (const z of [380, 580, 853]) for (const fields of [{ zone: z }, { s: { z, x: 1, y: 1 } }, { s: { zone: z } }]) {
    const before = DB.raw.prepare('SELECT data FROM characters').get().data;
    const res = await call(nhip, { o: 0, ...fields, hp: 100 });
    assert.equal(res.status, 403, JSON.stringify(fields));
    assert.equal(DB.raw.prepare('SELECT data FROM characters').get().data, before);
    assert.equal(forwarded.length, 0);
  }
});
await check('omitted zone uses saved position and cannot be selected by kill', async () => {
  const res = await call(nhip, { o: 0, s: null, k: [[853, 1, 75, 0, 0, 1, 1]] });
  assert.equal(res.status, 200);
  assert.equal(forwarded.at(-1).id, 'zone-319');
  assert.equal(read().exp, 0);
});
await check('missing character cannot forward a pulse', async () => {
  assert.equal((await call(nhip, { o: 1, zone: 380 })).status, 409);
  assert.equal(forwarded.length, 0);
});
await check('WS membership is invalid after a server move and cannot switch slots', async () => {
  const room = new Phong({}, env), sock = { uid: 1, roomZone: 319 };
  assert.equal(await room.vaoWS(sock, { o: 0, zone: 319 }), true);
  assert.equal(await room.dungBaiWS(sock), true);
  assert.equal(await room.vaoWS(sock, { o: 1, zone: 319 }), false);
  assert.equal(sock.o, 0);
  const h = read(); h.viTri.z = 37; save(h);
  assert.equal(await room.dungBaiWS(sock), false);
});
await check('public movement establishes the next WS zone; saved private entry still works', async () => {
  assert.equal((await call(nhip, { o: 0, s: { z: 11, x: 20, y: 20 } })).status, 200);
  assert.equal(read().viTri.z, 11);
  const h = read(); h.viTri = { z: 853, x: 1, y: 1 }; save(h);
  assert.equal((await call(nhip, { o: 0, s: { z: 853, x: 1, y: 1 } })).status, 200);
  assert.equal(forwarded.at(-1).id, 'zone-853');
});
await check('PUT preserves saved position when private entry or deletion is attempted', async () => {
  const h = hero();
  assert.deepEqual(hopNhat(env, 'zoneuser', { ...h, viTri: { z: 380, x: 1, y: 1 } }, h).viTri, h.viTri);
  assert.deepEqual(hopNhat(env, 'zoneuser', { ...h, viTri: null }, h).viTri, h.viTri);
});
await check('TK entry persists the authorized destination for WS and pulse', async () => {
  DB.raw.exec('INSERT INTO tong_kim(user_id,slot,phe,diem) VALUES(1,0,0,0)');
  const res = await call(tongKim, { o: 0, viec: 'vao' });
  assert.equal(res.status, 200);
  assert.equal(read().viTri.z, 380);
  save(hero());
  DB.raw.exec("INSERT INTO tk_tran(id,bai,bd,han,diem_tong,diem_kim,trang_thai) VALUES(1,380,datetime('now'),1800,0,0,1)");
  const view = await call(tongKim, { o: 0, viec: 'xemTran' });
  assert.equal((await view.json()).vao, undefined, 'view must not send client into a room without entry');
  assert.equal(read().viTri.z, 319);
});
DB.raw.close();
process.exitCode = failures ? 1 : 0;
