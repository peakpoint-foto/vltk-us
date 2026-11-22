// Audit 22/11/2026 (F09, F13): chợ trời qua Worker thật (portal/test/harness.mjs, D1 node:sqlite).
// Chạy: node --import ./backend/test/register.mjs backend/test/cho-market.mjs
import assert from 'node:assert/strict';
import { makeEnv, request, addUser, cookieFor } from '../../portal/test/harness.mjs';

const env = await makeEnv();
const hero = (name, gold, bag = []) => ({ v: 1, name, slot: 0, lvl: 20, exp: 0, gold, xu: 0, bag, equip: {}, attr: {} });
async function player(ten, gold, bag) {
  const id = await addUser(env, ten);
  await env.DB.prepare('INSERT INTO characters (user_id, slot, data) VALUES (?,0,?)').bind(id, JSON.stringify(hero(ten, gold, bag))).run();
  return { id, cookie: await cookieFor(env, id) };
}
const read = async id => JSON.parse((await env.DB.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(id).first()).data);
const cho = async (who, body) => { const r = await request(env, '/api/cho', { method: 'POST', cookie: who.cookie, body: { o: 0, ...body } }); return { status: r.status, body: await r.json() }; };
const sword = { k: 'srv:41', u: 1000001, n: 1 };

const seller = await player('nguoiban', 0, [sword]);
const buyerA = await player('nguoimuaa', 1_000_000);
const buyerB = await player('nguoimuab', 1_000_000);

// F13: thiếu giá, giá 0/âm, chuỗi không phải số đều bị từ chối và món vẫn còn trong túi
// (giá lẻ được làm tròn xuống theo F6, xem cho-gia-nguyen.mjs).
for (const gia of [undefined, 0, 0.5, -5, '12abc']) {
  const r = await cho(seller, { viec: 'dinhGia', u: sword.u, ...(gia === undefined ? {} : { gia }) });
  assert.equal(r.status, 400, `giá ${gia} phải bị từ chối`);
}
assert.equal((await read(seller.id)).bag.length, 1);

// Đăng bán: món rời túi người bán, có đúng một tin.
const listed = await cho(seller, { viec: 'dinhGia', u: sword.u, gia: 1000 });
assert.equal(listed.status, 200, JSON.stringify(listed.body));
assert.equal((await read(seller.id)).bag.length, 0);
const [tin] = (await cho(buyerA, { viec: 'ds' })).body.ds;
assert.equal(tin.gia, 1000);

// Hai người mua cùng lúc: đúng một người nhận món, người bán được cộng tiền đúng một lần.
const [ra, rb] = await Promise.all([cho(buyerA, { viec: 'mua', id: tin.id }), cho(buyerB, { viec: 'mua', id: tin.id })]);
const thang = [ra, rb].filter(r => r.status === 200);
if (process.env.DEBUG) console.log(JSON.stringify(ra), JSON.stringify(rb));
assert.equal(thang.length, 1, `đúng một lượt mua thành công (nhận ${ra.status}/${rb.status})`);
const [a, b, s] = await Promise.all([read(buyerA.id), read(buyerB.id), read(seller.id)]);
const items = [...a.bag, ...b.bag].filter(x => x.k === 'srv:41');
assert.equal(items.length, 1, 'món chỉ tồn tại ở một người mua');
assert.equal(s.gold, 1000, 'người bán nhận đúng giá niêm yết một lần');
const thue = Math.floor(1000 * (Number((await import('../src/gioihan.js')).GH.choTroi.thue) || 0) / 100);
assert.equal(a.gold + b.gold, 2_000_000 - 1000 - thue, 'chỉ một người mua bị trừ tiền (giá + thuế)');
assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM cho').first()).n, 0, 'tin đã bị xoá');

// Thu hồi chen với mua: chỉ một bên thắng, không nhân bản món.
const winner = a.bag.length ? buyerA : buyerB, other = winner === buyerA ? buyerB : buyerA;
const item2 = (await read(winner.id)).bag[0];
assert.equal((await cho(winner, { viec: 'dinhGia', u: item2.u, gia: 500 })).status, 200);
const [tin2] = (await cho(other, { viec: 'ds' })).body.ds;
const [thuHoi, mua] = await Promise.all([cho(winner, { viec: 'thuHoi', id: tin2.id }), cho(other, { viec: 'mua', id: tin2.id })]);
assert.equal([thuHoi, mua].filter(r => r.status === 200).length, 1, `thu hồi/mua: đúng một bên thành công (${thuHoi.status}/${mua.status})`);
const all = [...(await read(winner.id)).bag, ...(await read(other.id)).bag].filter(x => x.k === 'srv:41');
assert.equal(all.length, 1, 'không nhân bản món khi thu hồi chen với mua');

// Không mua được tin của chính mình.
const own = await player('tuban', 0, [{ k: 'srv:41', u: 1000002, n: 1 }]);
assert.equal((await cho(own, { viec: 'dinhGia', u: 1000002, gia: 10 })).status, 200);
const [tin3] = (await cho(own, { viec: 'toi' })).body.ds;
assert.equal((await cho(own, { viec: 'mua', id: tin3.id })).status, 409);
console.log('PASS chợ trời: giá nguyên dương, mua đồng thời một người thắng, thu hồi chen mua không nhân bản, không tự mua tin mình');
