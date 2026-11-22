// F01 / F-25: nhân vật + dấu minh_chu ghi trong MỘT lô D1, gửi lại không cộng hai lần.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { makeDB } from './d1shim.mjs';
import { chayCoThu } from '../src/nguyentu.js';
import { minhChu } from '../src/api/minhchu.js';

const SCHEMA = fileURLToPath(new URL('../schema.sql', import.meta.url));
const DDL = "CREATE TABLE IF NOT EXISTS minh_chu (" +
  "user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, slot INTEGER NOT NULL, " +
  "ngay TEXT NOT NULL, nv TEXT, xong INTEGER NOT NULL DEFAULT 0, thuong INTEGER NOT NULL DEFAULT 0, " +
  "luc TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, slot))";
const HERO = { name: 'MinhChu', lvl: 10, exp: 0, gold: 1000, bag: [], viTri: { z: 0, x: 0, y: 0 } };

function moi(hero = HERO) {
  const DB = makeDB(SCHEMA);
  DB.raw.exec(DDL);
  DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'minhchu','fixture','fixture')");
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));
  return DB;
}
const heroCua = (DB) => JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const hangHero = (DB) => DB.raw.prepare('SELECT data, ver FROM characters WHERE user_id=1 AND slot=0').get();
const hangMc = (DB) => DB.raw.prepare('SELECT user_id, slot, ngay, nv, xong, thuong FROM minh_chu WHERE user_id=1 AND slot=0').get() || null;
const tongMon = (hero) => (Array.isArray(hero.bag) ? hero.bag : []).reduce((n, b) => n + (Number(b && b.n) || 0), 0);

function goi(DB) {
  return async (body) => {
    const r = await chayCoThu({
      env: { DB }, nd: { id: 1, ten: 'minhchu' },
      request: new Request('https://local.invalid/api/minh-chu', { method: 'POST', body: JSON.stringify({ o: 0, ...body }) }),
    }, minhChu);
    return { status: r.status, ...(await r.json()) };
  };
}

async function nhanViec(call) {
  const nhan = await call({ viec: 'nhan' });
  assert.equal(nhan.status, 200);
  assert.ok(nhan.nvMc && nhan.nvMc.cay.length > 0, 'phải nhận được nhiệm vụ');
  assert.equal((await call({ viec: 'nguoi', ai: nhan.nvMc.nguoi })).status, 200);
  for (const cay of nhan.nvMc.cay) assert.equal((await call({ viec: 'haiBat', cay })).status, 200);
  return nhan.nvMc;
}

async function dungYen(fn) {
  const goc = Date.now;
  Date.now = () => goc() + 3000;
  try { return await fn(); } finally { Date.now = goc; }
}

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('PASS ' + name); }
  catch (e) { failed++; console.error('FAIL ' + name + ': ' + (e && e.message)); }
}

await test('hai ba cay roi nhan thuong cong dung mot lan', async () => {
  const DB = moi(); const call = goi(DB);
  const nv = await nhanViec(call);
  await dungYen(async () => {
    for (const cay of nv.cay) assert.equal((await call({ viec: 'hai', cay })).status, 200);
  });
  assert.equal(tongMon(heroCua(DB)), nv.cay.length);
  const truoc = heroCua(DB);
  const thuong = await call({ viec: 'thuong' });
  assert.equal(thuong.status, 200);
  const sau = heroCua(DB);
  assert.equal(sau.gold, truoc.gold + 20000);
  assert.ok(sau.exp > truoc.exp || sau.lvl > truoc.lvl, 'EXP phải tăng');
  assert.equal(hangMc(DB).xong, 1);
  assert.equal(hangMc(DB).thuong, 1);
  assert.deepEqual(JSON.parse(hangMc(DB).nv).cayXong.sort(), [...nv.cay].sort());
  const lai = await call({ viec: 'thuong' });
  assert.equal(lai.status, 409);
  assert.equal(lai.loi, 'Hôm nay đã nhận thưởng rồi');
  assert.equal(heroCua(DB).gold, sau.gold);
});

await test('lo hong truoc khi ghi thi hero va dau minh_chu khong doi', async () => {
  const DB = moi(); const call = goi(DB);
  const nv = await nhanViec(call);
  await dungYen(async () => {
    const truocHero = hangHero(DB), truocMc = hangMc(DB);
    const batch = DB.batch; let hong = true;
    DB.batch = async (list) => { if (hong) { hong = false; throw Error('fixture batch unavailable'); } return batch(list); };
    await assert.rejects(() => call({ viec: 'hai', cay: nv.cay[0] }), /fixture batch unavailable/);
    assert.deepEqual(hangHero(DB), truocHero);
    assert.deepEqual(hangMc(DB), truocMc);
    const lai = await call({ viec: 'hai', cay: nv.cay[0] });
    assert.equal(lai.status, 200);
    assert.equal(tongMon(heroCua(DB)), 1);
    assert.deepEqual(JSON.parse(hangMc(DB).nv).cayXong, [nv.cay[0]]);
  });
});

await test('ghi dau minh_chu hong thi phan thuong hero bi hoan tac', async () => {
  const DB = moi(); const call = goi(DB);
  const nv = await nhanViec(call);
  await dungYen(async () => {
    const truocHero = hangHero(DB), truocMc = hangMc(DB);
    DB.raw.exec("CREATE TRIGGER fail_mc BEFORE UPDATE ON minh_chu BEGIN SELECT RAISE(ABORT,'fixture marker failure'); END");
    await assert.rejects(() => call({ viec: 'hai', cay: nv.cay[0] }), /fixture marker failure/);
    assert.deepEqual(hangHero(DB), truocHero);
    assert.deepEqual(hangMc(DB), truocMc);
    DB.raw.exec('DROP TRIGGER fail_mc');
    assert.equal((await call({ viec: 'hai', cay: nv.cay[0] })).status, 200);
    assert.equal(tongMon(heroCua(DB)), 1);
  });
});

await test('mat phan hoi sau khi ghi thi gui lai tra 409 va chi cong mot lan', async () => {
  const DB = moi(); const call = goi(DB);
  const nv = await nhanViec(call);
  await dungYen(async () => {
    const batch = DB.batch;
    DB.batch = async (list) => { await batch(list); throw Error('fixture lost acknowledgement'); };
    await assert.rejects(() => call({ viec: 'hai', cay: nv.cay[0] }), /lost acknowledgement/);
    DB.batch = batch;
    assert.equal(tongMon(heroCua(DB)), 1);
    assert.deepEqual(JSON.parse(hangMc(DB).nv).cayXong, [nv.cay[0]]);
    const lai = await call({ viec: 'hai', cay: nv.cay[0] });
    assert.equal(lai.status, 409);
    assert.equal(lai.loi, 'Cây này đã hái rồi');
    assert.equal(tongMon(heroCua(DB)), 1);

    for (const cay of nv.cay.slice(1)) assert.equal((await call({ viec: 'hai', cay })).status, 200);
    DB.batch = async (list) => { await batch(list); throw Error('fixture lost reward ack'); };
    await assert.rejects(() => call({ viec: 'thuong' }), /lost reward ack/);
    DB.batch = batch;
    assert.equal(heroCua(DB).gold, 21000);
    assert.equal(hangMc(DB).thuong, 1);
    const laiThuong = await call({ viec: 'thuong' });
    assert.equal(laiThuong.status, 409);
    assert.equal(laiThuong.loi, 'Hôm nay đã nhận thưởng rồi');
    assert.equal(heroCua(DB).gold, 21000);
  });
});

await test('hai yeu cau song song chi cong mot lan', async () => {
  const DB = moi(); const call = goi(DB);
  const nv = await nhanViec(call);
  await dungYen(async () => {
    const hai = await Promise.all([call({ viec: 'hai', cay: nv.cay[0] }), call({ viec: 'hai', cay: nv.cay[0] })]);
    assert.equal(hai.filter((r) => r.status === 200).length, 1);
    assert.equal(hai.filter((r) => r.status === 409).length, 1);
    assert.equal(tongMon(heroCua(DB)), 1);
    assert.deepEqual(JSON.parse(hangMc(DB).nv).cayXong, [nv.cay[0]]);

    for (const cay of nv.cay.slice(1)) assert.equal((await call({ viec: 'hai', cay })).status, 200);
    const thuong = await Promise.all([call({ viec: 'thuong' }), call({ viec: 'thuong' })]);
    assert.equal(thuong.filter((r) => r.status === 200).length, 1);
    assert.equal(thuong.filter((r) => r.status === 409).length, 1);
    assert.equal(heroCua(DB).gold, 21000);
    assert.equal(hangMc(DB).thuong, 1);
  });
});


await test('hai song song haiBat khong ghi de cayXong', async () => {
  const DB = moi(); const call = goi(DB);
  const nv = await nhanViec(call);
  await dungYen(async () => {
    await Promise.allSettled([call({ viec: 'hai', cay: nv.cay[0] }), call({ viec: 'haiBat', cay: nv.cay[1] })]);
    let mc = JSON.parse(hangMc(DB).nv);
    if (!mc.cayXong.includes(nv.cay[0])) {
      const lai = await call({ viec: 'hai', cay: nv.cay[0] });
      assert.equal(lai.status, 200);
      mc = JSON.parse(hangMc(DB).nv);
    }
    assert.ok(mc.cayXong.includes(nv.cay[0]), 'cayXong phải giữ cây đã hái');
    const lai2 = await call({ viec: 'hai', cay: nv.cay[0] });
    assert.equal(lai2.status, 409, 'hái lại phải bị chặn');
    assert.equal(tongMon(heroCua(DB)), 1, 'không được nhân đôi món');
  });
});

await test('hai song song nguoi khong ghi de cayXong', async () => {
  const DB = moi(); const call = goi(DB);
  const nhan = await call({ viec: 'nhan' });
  assert.equal(nhan.status, 200);
  for (const cay of nhan.nvMc.cay) assert.equal((await call({ viec: 'haiBat', cay })).status, 200);
  await dungYen(async () => {
    await Promise.allSettled([call({ viec: 'hai', cay: nhan.nvMc.cay[0] }), call({ viec: 'nguoi', ai: nhan.nvMc.nguoi })]);
    let mc = JSON.parse(hangMc(DB).nv);
    if (!mc.cayXong.includes(nhan.nvMc.cay[0])) {
      const lai = await call({ viec: 'hai', cay: nhan.nvMc.cay[0] });
      assert.equal(lai.status, 200);
      mc = JSON.parse(hangMc(DB).nv);
    }
    assert.ok(mc.cayXong.includes(nhan.nvMc.cay[0]), 'cayXong phải giữ cây đã hái');
    assert.equal((await call({ viec: 'hai', cay: nhan.nvMc.cay[0] })).status, 409);
    assert.equal(tongMon(heroCua(DB)), 1);
  });
});

console.log(`${passed} minhchu atomic checks passed; ${failed} failed`);
process.exitCode = failed ? 1 : 0;
