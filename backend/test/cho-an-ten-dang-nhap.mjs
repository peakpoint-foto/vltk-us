// Chợ trời không được lộ tên đăng nhập của người bán: danh sách công khai và thông báo mua chỉ dùng tên nhân vật.
// Chạy: node --import ./backend/test/register.mjs backend/test/cho-an-ten-dang-nhap.mjs
import assert from 'node:assert/strict';
import { makeEnv, request, addUser, cookieFor } from '../../portal/test/harness.mjs';

const env = await makeEnv();
const hero = (name, gold, bag = []) => ({ v: 1, name, slot: 0, lvl: 20, exp: 0, gold, xu: 0, bag, equip: {}, attr: {} });
async function player(dangNhap, tenNv, gold, bag) {
  const id = await addUser(env, dangNhap);
  await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)').bind(id, JSON.stringify(hero(tenNv, gold, bag))).run();
  return { id, cookie: await cookieFor(env, id) };
}
const cho = async (who, body) => { const r = await request(env, '/api/cho', { method: 'POST', cookie: who.cookie, body: { o: 0, ...body } }); return { status: r.status, text: await r.text() }; };
const sword = { k: 'srv:41', u: 1000001, n: 1 };

const DANG_NHAP = 'taikhoanbiman', TEN_NV = 'HiepSiAnDanh';
const seller = await player(DANG_NHAP, TEN_NV, 0, [sword]);
const buyer = await player('nguoimuaxyz', 'KhachMua', 1_000_000);

assert.equal((await cho(seller, { viec: 'dinhGia', u: sword.u, gia: 1000 })).status, 200);

// Người mua và chính người bán xem danh sách: không được thấy tên đăng nhập, phải thấy tên nhân vật.
for (const [ten, who] of [['người mua', buyer], ['người bán', seller]]) {
  for (const viec of ['ds', 'mo', 'xem', 'toi']) {
    const r = await cho(who, { viec });
    assert.equal(r.status, 200, `${ten} ${viec}`);
    assert.ok(!r.text.includes(DANG_NHAP), `${ten} ${viec} lộ tên đăng nhập người bán`);
    if (viec !== 'toi' || who === seller) assert.ok(r.text.includes(TEN_NV), `${ten} ${viec} phải hiện tên nhân vật người bán`);
  }
}

// Thông báo mua cũng không được lộ.
const [tin] = JSON.parse((await cho(buyer, { viec: 'ds' })).text).ds;
const mua = await cho(buyer, { viec: 'mua', id: tin.id });
assert.equal(mua.status, 200, mua.text);
assert.ok(!mua.text.includes(DANG_NHAP), 'thông báo mua lộ tên đăng nhập người bán');

console.log('PASS chợ trời không lộ tên đăng nhập người bán qua danh sách và thông báo mua');
