// Chợ trời: mua tin phải chạy khi tham số số được gắn kiểu REAL (D1 có thể gắn số JS là REAL; node:sqlite mặc định cũng vậy).
// Trước đây cộng vàng người bán bằng `json_set(... + ?)` làm vàng thành số thực -> trigger wallet_validate_update chặn -> 500.
// Chạy: node --import ./backend/test/register.mjs backend/test/cho-mua-d1-so-thuc.mjs
import assert from 'node:assert/strict';
import { makeEnv, request, addUser, cookieFor } from '../../portal/test/harness.mjs';

const env = await makeEnv();
// Gắn số JS nguyên nguyên dạng (REAL) thay cho BigInt của harness, giống trường hợp xấu nhất của D1.
const goc = env.DB.prepare.bind(env.DB);
env.DB.prepare = (sql) => {
  const st = goc(sql), S = st.constructor;
  st.bind = (...args) => new S(st.db, sql, args.map((v) => (typeof v === 'boolean' ? Number(v) : v)));
  return st;
};
const hero = (name, gold, bag = []) => ({ v: 1, name, slot: 0, lvl: 2, exp: 0, gold, xu: 0, bag, equip: {}, attr: {} });
async function player(ten, h) {
  const id = await addUser(env, ten);
  await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)').bind(id, JSON.stringify(h)).run();
  return { id, cookie: await cookieFor(env, id) };
}
const read = async (id) => JSON.parse((await env.DB.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(id).first()).data);
const cho = async (who, body) => {
  const r = await request(env, '/api/cho', { method: 'POST', cookie: who.cookie, body: { o: 0, ...body } });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: r.status, body: j };
};

const seller = await player('banso', hero('Ban', 20, [{ k: 'ms:196', u: 1000000, n: 1, x: 2, y: 0 }]));
const buyer = await player('muaso', hero('Mua', 19));
assert.equal((await cho(seller, { viec: 'dinhGia', u: 1000000, n: 1, gia: 5 })).status, 200);
const id = (await cho(seller, { viec: 'toi' })).body.ds[0].id;
const r = await cho(buyer, { viec: 'mua', id });
assert.equal(r.status, 200, 'mua phải thành công, không 500 wallet-balance: ' + JSON.stringify(r.body));
assert.equal((await read(buyer.id)).gold, 14);
const sau = await read(seller.id);
assert.equal(sau.gold, 25);
const loai = (await env.DB.prepare("SELECT json_type(data,'$.gold') t FROM characters WHERE user_id=?").bind(seller.id).first()).t;
assert.equal(loai, 'integer', 'vàng người bán phải là số nguyên');
assert.equal((await cho(buyer, { viec: 'mua', id })).status, 409, 'tin đã bán');
console.log('PASS chợ trời: mua tin chạy khi tham số gắn REAL, vàng người bán vẫn là integer');
