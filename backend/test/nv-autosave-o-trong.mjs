// Hồi quy S1-1: PUT /api/nv/:slot không được ghi khi ô trống (đua với POST tạo nhân vật cùng ô).
import assert from 'node:assert/strict';
import { makeEnv, request, addUser, cookieFor } from '../../portal/test/harness.mjs';

const DOC = /^SELECT data(, ver)? FROM characters WHERE user_id = \? AND slot = \?$/;
const forged = { v: 1, name: 'Gia', slot: 0, lvl: 1, gold: 99999999, xu: 99999999, bag: [{ u: 501, n: 999, k: 'ms:392' }], attr: {} };

// 1) Ô trống: PUT bị từ chối, không tạo hàng.
{
  const env = await makeEnv();
  const uid = await addUser(env, 'autosave_trong');
  const cookie = await cookieFor(env, uid);
  const r = await request(env, '/api/nv/0', { method: 'PUT', cookie, body: { hero: forged } });
  assert.equal(r.status, 409);
  assert.equal(await env.DB.prepare('SELECT 1 FROM characters WHERE user_id=?').bind(uid).first(), null);
}

// 2) Đua: PUT đọc thấy ô trống, POST tạo nhân vật xong TRƯỚC khi PUT ghi → hàng mới còn nguyên dữ liệu máy chủ.
{
  const env = await makeEnv();
  const uid = await addUser(env, 'autosave_dua');
  const cookie = await cookieFor(env, uid);
  const prepare = env.DB.prepare.bind(env.DB);
  let daTao = false, taoXong = null;
  env.DB.prepare = (sql) => {
    const st = prepare(sql);
    if (!DOC.test(sql)) return st;
    return {
      bind: (...a) => {
        const b = st.bind(...a);
        return { ...b, first: async (...x) => {
          const row = await b.first(...x);
          if (!row && !daTao) {
            daTao = true;
            taoXong = await request(env, '/api/nv/0', { method: 'POST', cookie, body: { hero: { name: 'DuaTao', series: 0, sex: 'm' } } });
          }
          return row;
        } };
      },
    };
  };
  const r = await request(env, '/api/nv/0', { method: 'PUT', cookie, body: { hero: forged } });
  assert.ok(daTao, 'phải chèn lượt tạo nhân vật giữa đọc và ghi');
  assert.equal(taoXong.status, 200);
  const tao = (await taoXong.json()).hero;
  assert.notEqual(r.status, 200, 'autosave đọc ô trống không được báo thành công');
  const luu = JSON.parse((await env.DB.prepare('SELECT data FROM characters WHERE user_id=?').bind(uid).first()).data);
  assert.equal(luu.name, 'DuaTao');
  assert.equal(luu.gold, tao.gold);
  assert.equal(luu.xu ?? 0, tao.xu ?? 0);
  assert.deepEqual(luu.bag ?? [], tao.bag ?? []);
  assert.notEqual(luu.gold, forged.gold);
}

// 3) Ô đã có nhân vật: autosave hợp lệ vẫn thành công và vẫn giữ tài sản máy chủ.
{
  const env = await makeEnv();
  const uid = await addUser(env, 'autosave_hople');
  const cookie = await cookieFor(env, uid);
  const tao = await request(env, '/api/nv/0', { method: 'POST', cookie, body: { hero: { name: 'HopLe', series: 0, sex: 'm' } } });
  assert.equal(tao.status, 200);
  const hero = (await tao.json()).hero;
  const r = await request(env, '/api/nv/0', { method: 'PUT', cookie, body: { hero: { ...hero, gold: 99999999, auto: { volume: 0.5 } } } });
  assert.equal(r.status, 200);
  const luu = JSON.parse((await env.DB.prepare('SELECT data FROM characters WHERE user_id=?').bind(uid).first()).data);
  assert.equal(luu.gold, hero.gold);
  assert.deepEqual(luu.auto, { volume: 0.5 });
}
console.log('PASS nv-autosave-o-trong');
