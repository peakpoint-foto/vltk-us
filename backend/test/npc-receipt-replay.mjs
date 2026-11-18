// Sequential replay: the same HTTP request twice must never debit the same inputs twice.
// Real handlers, declared schema, SQLite; no TEST_MODE and no SQL auto-healing.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {npcKimHoang, idTS} from '../src/api/npckimhoang.js';
import {satThu} from '../src/api/satthu.js';
import {npcVang} from '../src/api/npcvang.js';
import {coMon} from '../src/api/npchang.js';
import {dat, kichO} from '../src/luoi.js';
import {hopNhat} from '../src/api/nv.js';
import V from '../src/do-vang.json';

const DB = makeStrictDB(fileURLToPath(new URL('../schema.sql', import.meta.url)));
const env = {DB};
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'receipts','fixture','fixture')");
const TS = V.trangSuc;
const read = () => JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const save = h => DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(h));
const seed = (extra = {}) => {
  DB.raw.exec('DELETE FROM characters;DELETE FROM npc_receipts');
  const hero = {name:'ReceiptActor', lvl:100, exp:0, gold:100_000_000, xu:50, bag:[], equip:{}, skills:{}, attr:{}, viTri:{z:78,x:100,y:100}, ...extra};
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));
  return hero;
};
const call = (handler, body) => chayCoThu({env, nd:{id:1,ten:'receipts'}, request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})}, handler);
const receipts = () => DB.raw.prepare('SELECT kind,fingerprint,ket FROM npc_receipts').all();
const uidMax = h => Math.max(...h.bag.map(b => Number(b.u) || 0));
const valid = h => {
  const uids = new Set(), cells = new Set();
  for (const b of h.bag) {
    assert.ok(Number.isSafeInteger(b.n) && b.n > 0 && b.n <= 99, `invalid stack ${b.k}:${b.n}`);
    assert.ok(!uids.has(b.u), 'duplicate local UID');
    uids.add(b.u);
    const [w, height] = kichO(b.k);
    assert.ok(Number.isInteger(b.x) && Number.isInteger(b.y), 'unplaced item');
    for (let y = b.y; y < b.y + height; y++) for (let x = b.x; x < b.x + w; x++) {
      const c = y * 6 + x;
      assert.ok(!cells.has(c), 'overlap');
      cells.add(c);
    }
  }
};

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('PASS ' + name); }
  catch (e) { failed++; console.error('FAIL ' + name + ': ' + e.message); }
}
const nguyenLieu = () => [{u:40, k:TS.nl.vd[0], n:5, x:1, y:0}, {u:30, k:TS.nl.vd[1], n:5, x:2, y:0}];
// The selected ring carries UID 1_000_000 — exactly what uMoi hands to a fresh item — so without
// an explicit reservation the output would inherit the consumed ring's UID.
const nap = () => {
  const h = seed({bag:[...nguyenLieu()]});
  const ring = {u:1_000_000, k:'hk:5443', n:1};
  assert.ok(dat(h.bag, ring), 'fixture must fit');
  assert.equal(uidMax(h), ring.u, 'fixture ring must hold the highest local UID');
  save(h);
  return ring;
};

await test('Kim Hoàng nang: identical sequential resend is refused without a second debit', async () => {
  const ring = nap();
  const body = {viec:'nang', u:ring.u};
  const first = await call(npcKimHoang, body);
  assert.equal(first.status, 200, await first.text());
  const afterFirst = read();
  assert.equal(coMon(afterFirst, 'hk:5443'), 0);
  assert.equal(coMon(afterFirst, 'hk:5444'), 1);
  const out = afterFirst.bag.find(b => b.k === 'hk:5444');
  assert.notEqual(out.u, ring.u, 'output must not recycle the consumed UID');
  const second = await call(npcKimHoang, body);
  assert.equal(second.status, 409, await second.text());
  assert.deepEqual(read(), afterFirst, 'resend must not debit again');
  assert.equal(receipts().length, 1);
  valid(read());
});

await test('Kim Hoàng phantach: identical sequential resend cannot dismantle twice', async () => {
  const h = seed({bag:[]});
  const ring = {u:1_000_000, k:'hk:5443', n:1, d:[['hpMax', 17]]};
  assert.ok(dat(h.bag, ring));
  save(h);
  const body = {viec:'phantach', u:ring.u, kieu:'tiendong'};
  const first = await call(npcKimHoang, body);
  assert.equal(first.status, 200, await first.text());
  assert.equal(read().xu, 60);
  const second = await call(npcKimHoang, body);
  assert.equal(second.status, 409, await second.text());
  assert.equal(read().xu, 60, 'coins must not be credited twice');
  assert.equal(read().bag.length, 0);
  assert.equal(receipts().length, 1);
});

await test('Kim Hoàng receipt blocks the same operation even if the identical item reappears', async () => {
  const h = seed({bag:[]});
  const ring = {u:1_000_000, k:'hk:5443', n:1, d:[['hpMax', 17]]};
  assert.ok(dat(h.bag, ring));
  save(h);
  const body = {viec:'phantach', u:ring.u, kieu:'tiendong'};
  assert.equal((await call(npcKimHoang, body)).status, 200);
  // Same UID and same metadata again (state restored / duplicated elsewhere): the durable
  // receipt, not the current bag, decides that this operation already ran.
  const restored = read();
  assert.ok(dat(restored.bag, {...ring}));
  save(restored);
  const replay = await call(npcKimHoang, body);
  assert.equal(replay.status, 409);
  const j = await replay.json();
  assert.match(j.loi, /đã hoàn tất/);
  assert.equal(read().xu, 60, 'coins must not be credited twice');
  assert.equal(coMon(read(), 'hk:5443'), 1, 'the reappeared input must survive');
});

await test('Kim Hoàng later operation on the upgraded output still succeeds', async () => {
  const ring = nap();
  assert.equal((await call(npcKimHoang, {viec:'nang', u:ring.u})).status, 200);
  const out = read().bag.find(b => b.k === 'hk:5444');
  assert.notEqual(out.u, ring.u, 'output must not reuse the consumed input UID');
  const merged = hopNhat(env, 'receipts', { ...read(), uMax: 1 }, read());
  assert.equal(merged.uMax, read().uMax, 'autosave must keep the server uMax counter');
  const next = await call(npcKimHoang, {viec:'nang', u:out.u});
  assert.equal(next.status, 200, await next.text());
  const out2 = read().bag.find(b => b.k === 'hk:5445');
  assert.notEqual(out2.u, out.u, 'second output must use a fresh UID');
  assert.notEqual(out2.u, ring.u, 'second output must not cycle back to the first input UID');
  assert.equal(coMon(read(), 'hk:5445'), 1);
  assert.equal(receipts().length, 2);
  const before = read();
  const replay = await call(npcKimHoang, {viec:'nang', u:ring.u});
  assert.equal(replay.status, 409, 'delayed replay after interleaved operations must fail');
  assert.deepEqual(read().bag, before.bag, 'delayed replay must not consume anything');
});

await test('Sát Thủ does not expose loot before kill; rejected claim keeps the rolled reward', async () => {
  seed({lvl:25, bag:[]});
  const random = Math.random;
  try {
    Math.random = () => 0;
    assert.equal((await call(satThu, {viec:'nhan'})).status, 200);
    const nhan = read().satThu;
    assert.equal(nhan.thuong, undefined, 'reward must not be visible at task creation');

    const full = read();
    full.satThu = {...nhan, xong:1};
    while (full.bag.length < 60) {
      assert.ok(dat(full.bag, {u:1_000_000 + full.bag.length, k:'ms:9106', n:1, m:1}), 'fixture must fit');
    }
    save(full);
    const before = read();
    const refused = await call(satThu, {viec:'nhan'});
    assert.equal(refused.status, 409, await refused.text());
    const afterRefused = read();
    assert.deepEqual(afterRefused.bag, before.bag, 'rejected claim must not move items');
    assert.equal(afterRefused.satThu.xong, 1, 'completed task must be kept');
    const thuong = structuredClone(afterRefused.satThu.thuong);
    assert.ok(Array.isArray(thuong) && thuong.length > 0, 'rejected claim must record the rolled reward');
    const concurrent = read(); concurrent.gold += 777; save(concurrent);

    // A different RNG must not change the stored reward on the next claim.
    Math.random = () => 0.99;
    const cleared = read();
    cleared.bag = [];
    save(cleared);
    const claim = await call(satThu, {viec:'nhan'});
    assert.equal(claim.status, 200, await claim.text());
    const after = read();
    assert.equal(after.gold, 100_000_777, 'concurrent gold update must survive the claim');
    assert.equal(after.satThu, undefined, 'task must be consumed');
    const mong = {};
    for (const item of thuong) mong[item.k] = (mong[item.k] || 0) + item.n;
    for (const [k, n] of Object.entries(mong)) assert.equal(coMon(after, k), n, `missing ${k}`);
    assert.equal(after.bag.reduce((t, b) => t + (mong[b.k] ? 0 : b.n), 0), 0, 'no extra item may be granted');
    valid(after);
  } finally { Math.random = random; }
});

await test('Sát Thủ reload không nhận nhiệm vụ bị thay thế trong cửa sổ pending', async () => {
  const h = seed({bag:[]});
  h.satThu = {nv:1, cap:20, xong:1, luc:1};
  save(h);
  const prepare = DB.prepare;
  let selects = 0;
  DB.prepare = (query) => {
    const st = prepare(query);
    return { ...st, bind: (...args) => {
      const b = st.bind(...args);
      return { ...b, first: async (...cols) => {
        const row = await b.first(...cols);
        if (/^SELECT id, data, ver FROM characters WHERE user_id = \? AND slot = \?$/.test(query) && ++selects === 2) {
          const replaced = read();
          replaced.satThu = {nv:1, cap:20, xong:1, luc:2};
          save(replaced);
          return DB.raw.prepare(query).get(...args);
        }
        return row;
      }};
    }};
  };
  try {
    const r = await call(satThu, {viec:'nhan'});
    assert.equal(r.status, 409, await r.text());
    const after = read();
    assert.equal(after.satThu.xong, 1, "replacement task must be kept unchanged");
    assert.equal(after.satThu.thuong, undefined, 'must not roll or grant for the replacement task');
    assert.equal(after.bag.length, 0, 'must not grant loot');
  } finally { DB.prepare = prepare; }
});
await test('Thợ Rèn Truyền Thuyết pins the phôi when the retry finds new metadata at the same UID', async () => {
  const hkmp = V.hkmp[0].mon[0], dich = V.vodanh[0].nhanh[0].mon[0], cp = V.chiPhi.nangVoDanh;
  const h = seed({bag:[]});
  const phoi = {u:1_000_000, k:'hk:' + hkmp, n:1, d:[['lifemax_v', 120]]};
  assert.ok(dat(h.bag, phoi));
  assert.ok(dat(h.bag, {u:40, k:V.vat_k.manhHK, n:cp.manh, x:1, y:0}), 'fixture must fit materials');
  assert.ok(dat(h.bag, {u:30, k:V.vat_k.ktThach, n:cp.ktThach, x:2, y:0}), 'fixture must fit materials');
  save(h);
  const prepare = DB.prepare;
  let swap = true;
  DB.prepare = query => {
    if (query !== 'SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?') return prepare(query);
    const st = prepare(query);
    return {...st, bind:(...args) => {
      const bound = st.bind(...args);
      return {...bound, first: async () => {
        const row = await bound.first();
        if (row && swap) {
          swap = false;
          const next = JSON.parse(row.data);
          next.bag.find(b => b.k === phoi.k && Number(b.u) === phoi.u).d = [['lifemax_v', 999]];
          DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(next));
        }
        return row;
      }};
    }};
  };
  try {
    const r = await call(npcVang, {npc:'truyen-thuyet', viec:'nang', u:phoi.u, id:dich});
    assert.equal(r.status, 409, await r.text());
  } finally { DB.prepare = prepare; }
  const after = read();
  assert.equal(coMon(after, phoi.k), 1, 'the changed phôi must survive');
  assert.deepEqual(after.bag.find(b => b.k === phoi.k).d, [['lifemax_v', 999]]);
  assert.equal(coMon(after, 'hk:' + dich), 0, 'no output may be credited');
  assert.equal(coMon(after, V.vat_k.manhHK), cp.manh, 'materials must be untouched');
});

console.log(`${passed} receipt/replay checks passed; ${failed} failed`);
process.exitCode = failed ? 1 : 0;
