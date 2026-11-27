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
// Trần 50 tin/người bán (T17, 27/11/2026): tin 51 bị từ chối, món vẫn ở túi; hai lần đăng song song ở tin thứ 50 chỉ một lần thắng;
// thu hồi một tin thì đăng lại được; `toi` luôn trả đủ mọi tin của mình (không còn tin vô hình ngoài hàng 50).
{
  const bag = Array.from({ length: 53 }, (_, i) => ({ k: 'srv:41', u: 4000000 + i, n: 1 }));
  const nb = await player('ban50tin', 0, bag);
  for (let i = 0; i < 49; i++) assert.equal((await cho(nb, { viec: 'dinhGia', u: 4000000 + i, gia: 100 + i })).status, 200, 'tin ' + (i + 1));
  const [p1, p2] = await Promise.all([cho(nb, { viec: 'dinhGia', u: 4000049, gia: 500 }), cho(nb, { viec: 'dinhGia', u: 4000050, gia: 501 })]);
  assert.deepEqual([p1.status, p2.status].sort(), [200, 409], `đăng song song ở tin thứ 50: đúng một lần thắng (${p1.status}/${p2.status})`);
  assert.match(JSON.stringify([p1.body, p2.body]), /tối đa 50 tin/);
  const dem = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM cho WHERE user_id = ?').bind(nb.id).first()).n;
  assert.equal(await dem(), 50);
  assert.equal((await read(nb.id)).bag.length, 53 - 50, 'đúng 50 món rời túi, lần bị từ chối không mất món');
  const quaTran = await cho(nb, { viec: 'dinhGia', u: 4000051, gia: 900 });
  assert.equal(quaTran.status, 409); assert.equal((await read(nb.id)).bag.length, 3, 'tin thứ 51 bị từ chối: món vẫn ở túi');
  assert.equal((await cho(nb, { viec: 'toi' })).body.ds.length, 50, 'toi trả đủ 50 tin của mình');
  const [dau] = (await cho(nb, { viec: 'toi' })).body.ds;
  assert.equal((await cho(nb, { viec: 'thuHoi', id: dau.id })).status, 200);
  assert.equal((await cho(nb, { viec: 'dinhGia', u: 4000051, gia: 900 })).status, 200, 'thu hồi bớt thì đăng tiếp được');
  assert.equal(await dem(), 50);
}
// Metadata món (27/11/2026): `ds` trả `mon` = dòng thuộc tính d / cấp m (client vẽ tooltip, tìm theo dòng thuộc tính); không lộ JSON thô `item`, u, n, x, y.
{
  const dong = [{ a: 'sublevel_v', v: [7] }];
  const ban = await player('bandodac', 0, [{ k: 'meleeweapon:1', u: 5000001, n: 1, d: dong, m: 3, x: 2, y: 3 }, { k: 'srv:41', u: 5000002, n: 1 }]);
  assert.equal((await cho(ban, { viec: 'dinhGia', u: 5000001, gia: 777 })).status, 200);
  assert.equal((await cho(ban, { viec: 'dinhGia', u: 5000002, gia: 778 })).status, 200);
  const nguoiXem = await player('nguoixemds', 0);
  for (const [ten, r] of [['toi', await cho(ban, { viec: 'toi' })], ['ds công khai', await cho(nguoiXem, { viec: 'ds' })]]) {
    const t = r.body.ds.find(x => x.gia === 777), thuong = r.body.ds.find(x => x.gia === 778);
    assert.deepEqual(t.mon.d, dong, ten + ': dòng thuộc tính d'); assert.equal(t.mon.m, 3, ten + ': cấp m');
    assert.equal(t.mon.k, 'meleeweapon:1'); for (const f of ['u', 'n', 'x', 'y']) assert.equal(f in t.mon, false, ten + ': mon không có ' + f);
    assert.equal('item' in t, false, ten + ': không lộ JSON thô'); assert.equal(thuong.mon?.d, undefined, ten + ': món thường không có d');
  }
  // món lớn nhất (2 × 4): sạp 6 × 10 xếp được 6 món (3 / hàng × 2 hàng), món thứ 7 không còn ô → 409, món vẫn ở túi; thu hồi bớt thì đăng tiếp được
  const to = await player('ban2x4', 0, Array.from({ length: 8 }, (_, i) => ({ k: 'meleeweapon:34', u: 6000000 + i, n: 1 })));
  for (let i = 0; i < 6; i++) assert.equal((await cho(to, { viec: 'dinhGia', u: 6000000 + i, gia: 50 + i })).status, 200, 'món to ' + (i + 1));
  const day = await cho(to, { viec: 'dinhGia', u: 6000006, gia: 10 });
  assert.equal(day.status, 409); assert.match(JSON.stringify(day.body), /không còn đủ ô/);
  assert.equal((await read(to.id)).bag.length, 2, 'tin bị từ chối: món vẫn ở túi');
  const [dau] = (await cho(to, { viec: 'toi' })).body.ds;
  assert.equal((await cho(to, { viec: 'thuHoi', id: dau.id })).status, 200);
  assert.equal((await cho(to, { viec: 'dinhGia', u: 6000006, gia: 10 })).status, 200, 'có chỗ lại thì đăng được');
}
console.log('PASS chợ trời: giá nguyên dương, mua đồng thời một người thắng, thu hồi chen mua không nhân bản, không tự mua tin mình, trần 50 tin/người bán');

// Client src/game/chotroi.js ↔ Worker thật: DOM giả tối thiểu, mạng thật = Net.cho (net.js) -> fetch -> Worker /api/cho.
// Hợp đồng đang chạy: ds/toi trả hàng { id, ten, u, n, k, gia, luc } (không có it / mua); mua + thuHoi định tin theo id; dinhGia nhận u, n, gia.
{
  class El {
    constructor(tag) { this.tag = tag; this.style = {}; this.children = []; this.className = ""; this.dataset = {}; this.title = ""; this.textContent = ""; this.value = ""; this.innerHTML = ""; this.parent = null; this.classList = { add() {}, contains: () => false }; }
    get firstChild() { return this.children[0] || null; }
    appendChild(c) { c.parent = this; this.children.push(c); return c; }
    append(...cs) { cs.forEach((c) => this.appendChild(c)); }
    insertBefore(c) { c.parent = this; this.children.unshift(c); return c; }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); }
    cloneNode() { const e = new El(this.tag); Object.assign(e.style, this.style); return e; }
    querySelector() { return new El("x"); }
    querySelectorAll(sel) { return sel === ".jw-it" ? this.children.filter((c) => c.className === "jw-it") : []; }
    addEventListener() {} focus() {} select() {} blur() {} getBoundingClientRect() { return { left: 0, top: 0, width: 1024 }; }
  }
  class Win {
    constructor(sec) { this.def = { sec, order: [] }; this.el = new El("w"); this.visible = false; this.cb = {}; this.nodes = {}; this.vals = {}; this.on_ = {}; }
    node(k) { return (this.nodes[k] ??= new El("n")); }
    on(k, fn) { this.on_[k] = fn; return this; }
    set(k, v) { this.vals[k] = v; }
    show() { this.visible = true; }
    hide() { this.visible = false; if (this.cb.hide) this.cb.hide(); }
    hideItem() { return this; } check() { return this; } item() { return {}; } _wire() {} _paint() {} _img() {}
  }
  const SEC = {
    sap: { ItemBox: { x: 0, y: 0, w: 168, h: 280, unitBorder: 2 }, Settings: {} },
    dinhgia: { PriceInput: { x: 10, w: 88, color: [255, 255, 255] }, Main: { w: 122, h: 115 } },
    loirao: { Main: { w: 300, h: 100 }, AdvEditor: { maxLen: 16, color: [0, 0, 0] } },
    chotroi: { SellType: { x: 20, w: 60 }, MarketGoods: { w: 160, h: 80 }, MarketGoods_OriginalPrice_Number: { x: 60, w: 50 }, MarketGoods_Price_Number: { x: 60 }, MarketGoods_Buy: { x: 100, y: 50 }, MarketGoods_GoodsName: {}, MarketGoods_OriginalPrice: {}, MarketGoods_Price: {} },
  };
  const wins = {}, W = { root: new El("root"), base: "", get: (n) => (wins[n] ??= new Win(SEC[n] || { Main: { w: 1, h: 1 } })) };
  Object.assign(globalThis, { window: {}, document: { createElement: (t) => new El(t), body: { classList: { contains: () => false } }, addEventListener() {}, dispatchEvent() {} } });
  const { ItemDB } = await import('../../src/game/itemdb.js');
  const { Net } = await import('../../src/game/net.js');
  const { ChoTroi } = await import('../../src/game/chotroi.js');
  ItemDB.by = new Map([['ms:41', { k: 'ms:41', n: 'Kiếm Thử', ic: 'kiem.png', c: [1, 1], t: 0 }]]);

  globalThis.fetch = async (path, o) => {
    const r = await request(env, path, { method: o.method, cookie: who.cookie, body: o.body ? JSON.parse(o.body) : undefined });
    return { ok: r.ok, status: r.status, json: () => r.json() };
  };
  let who = null, me = null, msgs = [], tips = [], opened = [], dangChoi = null, giu = null;
  const sent = [];
  const api = {
    // dangChoi: giả lập đổi nhân vật giữa lúc chờ phản hồi; giu: giữ lại phản hồi của MỘT yêu cầu "toi" cho tới khi giu.tha()
    P: { audio: { ui() {} } }, hero: () => dangChoi || me, luat: () => ({ choTroi: { thue: 10 } }), msg: (t) => msgs.push(t),
    cho: (b) => {
      sent.push(b);
      const p = Net.cho(0, b).then((j) => { if (j.nv) me = j.nv; return j; }).catch((e) => { msgs.push(e.message); return null; });
      if (giu && !giu.dung && b.viec === 'toi') { giu.dung = true; return p.then((j) => new Promise((r) => { giu.tha = () => r(j); })); }
      return p;
    },
  };
  const gw = { W, api, _hideTip() {}, _showTip: (it, e, g) => tips.push([it, g]), _tradeOpen: (mode, it) => opened.push([mode, it]), refresh() {}, _bagSig: null };
  const C = new ChoTroi(gw);
  const noi = () => new Promise((r) => setTimeout(r, 20));
  const sapItems = () => W.get('sap').node('ItemBox').children.filter((c) => c.className === 'jw-it');
  const hang = () => C.o.map((q) => ({ ten: q.ten.textContent, chu: q.chu.textContent, so: q.so.textContent })).filter((q) => q.ten);

  await env.DB.prepare('DELETE FROM cho').run(); // dọn tin còn lại của các ca trên
  const nguoiBan = await player('banclient', 0, [{ k: 'srv:41', u: 2000001, n: 3 }, { k: 'srv:41', u: 2000002, n: 1 }]);
  const nguoiMua = await player('muaclient', 1_000_000);
  const nv = (p) => read(p.id);

  // Người bán: định giá món trong túi -> ListingId ở server, túi mất đúng cả chồng, sạp của mình hiện món + giá thu nhập / giá người mua gồm thuế
  who = nguoiBan; me = await nv(nguoiBan);
  C.moSapMinh(); await noi(); // mở khung Rao bán: tải tin của mình (viec toi)
  assert.equal(sent.at(-1).viec, 'toi'); assert.equal(sapItems().length, 0);
  C.dinhGiaMon(me.bag[0], null);
  assert.equal(C.gia.it.u, 2000001);
  C._giaInp.value = '1000'; wins.dinhgia.on_.OkBtn(); await noi();
  assert.deepEqual(sent.at(-1), { viec: 'dinhGia', u: 2000001, n: 3, gia: 1000 }, 'client gửi u/n/gia mà server đọc');
  assert.equal((await nv(nguoiBan)).bag.length, 1, 'cả chồng rời túi');
  let [tin] = (await env.DB.prepare('SELECT id, n, u, k FROM cho').all()).results;
  assert.equal(tin.n, 3);
  assert.equal(C.minh.ds.length, 1, 'ds của server -> sạp của mình');
  assert.equal(C.minh.ds[0].listingId, tin.id); assert.equal(C.minh.ds[0].mua, 1100);
  assert.equal(sapItems().length, 1, 'khung sạp vẽ món vừa bày');
  { const h = C._hangIt({ id: 9, u: 7, n: 2, k: 'srv:41', gia: 100, mon: { d: [{ a: 'x' }], m: 2, u: 99, n: 99 } }); assert.deepEqual(h.d, [{ a: 'x' }], 'metadata máy chủ vào món của client'); assert.equal(h.m, 2); assert.equal(h.u, 7); assert.equal(h.n, 2); assert.equal(h.listingId, 9); }
  sapItems()[0].onmousemove({}); assert.ok(tips.at(-1)[1].some((l) => /1\D?100/.test(l)), 'giá người mua gồm thuế 10%');

  // Bảng Chợ Trời của chính người bán: tin hiện đúng món + số lượng, chủ sạp là "Bạn", nút Mua không mở khung mua
  W.get('chotroi').visible = true; await C._taiBang();
  assert.deepEqual(hang().map((h) => [h.ten, h.chu]), [['Kiếm Thử ×3', 'Bạn']]);
  C.o[0].bi.fn(); assert.equal(opened.length, 0, 'tin của mình không mở khung mua'); assert.equal(wins.sap.visible, true);

  // Người mua: thấy tin với chủ sạp thật, mua theo id -> nhận cả chồng, trả giá + thuế, người bán nhận giá niêm yết, bảng tải lại
  who = nguoiMua; me = await nv(nguoiMua); C.ids = new Set(); C.minh = { ds: [], an: 0 };
  await C._taiBang();
  assert.equal(hang().length, 1); assert.equal(hang()[0].chu, 'banclient');
  C.o[0].bi.fn(); assert.equal(opened.length, 1); assert.equal(opened[0][0], 'sap');
  const mon = opened[0][1];
  assert.equal(mon.listingId, tin.id); assert.equal(mon.mua, 1100); assert.equal(mon.n, 3); assert.equal(mon.k, 'srv:41');
  await C.mua(mon); await noi();
  assert.deepEqual(sent.filter((b) => b.viec === 'mua').at(-1), { viec: 'mua', id: tin.id }, 'mua gửi id tin');
  const m2 = await nv(nguoiMua);
  assert.equal(m2.gold, 1_000_000 - 1100); assert.equal(m2.bag.find((b) => b.k === 'srv:41').n, 3, 'món nguyên cả chồng');
  assert.equal((await nv(nguoiBan)).gold, 1000);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM cho').first()).n, 0);
  assert.equal(C.ds.length, 0, 'bảng tải lại sau khi mua'); assert.equal(C.o[0].d.style.visibility, 'hidden', 'ô hàng đã bán bị ẩn');

  // Mua tin không còn: báo lỗi của server, không mất tiền, bảng vẫn tải lại
  const truoc = (await nv(nguoiMua)).gold; msgs = [];
  assert.equal(await C.mua(mon), null); await noi(); assert.match(msgs.at(-1), /Tin đã bán/); assert.equal((await nv(nguoiMua)).gold, truoc);

  // Người bán: thu hồi theo id -> món về túi nguyên vẹn, sạp trống; 
  who = nguoiBan; me = await nv(nguoiBan);
  C.dinhGiaMon(me.bag[0], null); C._giaInp.value = '500'; wins.dinhgia.on_.OkBtn(); await noi();
  const k0 = sapItems().length; assert.equal(k0, 1);
  const [tin2] = (await env.DB.prepare('SELECT id, user_id FROM cho').all()).results;
  sapItems()[0].oncontextmenu({ preventDefault() {} }); await noi();
  assert.deepEqual(sent.filter((b) => b.viec === 'thuHoi').at(-1), { viec: 'thuHoi', id: tin2.id });
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM cho').first()).n, 0); assert.equal(sapItems().length, 0, 'sạp trống sau thu hồi');
  assert.equal((await nv(nguoiBan)).bag.length, 1, 'món về túi');

  // món khóa bảo hiểm bị client chặn, không gửi gì lên server
  const guiTruoc = sent.length; C.dinhGiaMon({ ...me.bag[0], kbh: 1 }, null); assert.equal(sent.length, guiTruoc);
  // Giá vượt trần 1e9: máy chủ cắt ngầm xuống 1e9 (người bán mất tiền) -> client chặn trước, không gửi gì, món vẫn ở túi
  me = await nv(nguoiBan); msgs = [];
  C.dinhGiaMon(me.bag[0], null); C._giaInp.value = '2000000000';
  const guiTruocGia = sent.length; wins.dinhgia.on_.OkBtn(); await noi();
  assert.equal(sent.length, guiTruocGia, 'giá vượt trần không gửi lên máy chủ');
  assert.match(msgs.at(-1), /tối đa/); assert.equal((await nv(nguoiBan)).bag.length, 1); assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM cho').first()).n, 0);
  wins.dinhgia.hide();

  // Phản hồi cũ đến muộn: yêu cầu "toi" chụp lúc sạp còn 1 tin, trong lúc chờ người bán thu hồi tin -> phản hồi cũ KHÔNG được vẽ lại tin đã thu hồi
  C.dinhGiaMon(me.bag[0], null); C._giaInp.value = '700'; wins.dinhgia.on_.OkBtn(); await noi();
  assert.equal(C.minh.ds.length, 1);
  giu = {}; const cu = C._taiMinh(); await noi();
  assert.equal(typeof giu.tha, 'function', 'yêu cầu toi đang bị giữ');
  await C.thuHoi(C.minh.ds[0]); assert.equal(C.minh.ds.length, 0, 'thu hồi xong: sạp trống');
  giu.tha(); await cu; assert.equal(C.minh.ds.length, 0, 'phản hồi toi cũ (còn tin đã thu hồi) không vẽ đè sạp mới'); assert.equal(sapItems().length, 0);
  giu = null;

  // Đổi nhân vật giữa lúc chờ: phản hồi của nhân vật cũ không được áp lên sạp của nhân vật mới
  C.dinhGiaMon((await nv(nguoiBan)).bag[0], null); C._giaInp.value = '800'; wins.dinhgia.on_.OkBtn(); await noi();
  assert.equal(C.minh.ds.length, 1);
  giu = {}; const cu2 = C._taiMinh(); await noi();
  C.minh = { ds: [], an: 0 }; dangChoi = { slot: 1, name: 'NhanVatKhac' }; // đã chuyển sang nhân vật khác (sạp mới trống)
  giu.tha(); await cu2; assert.equal(C.minh.ds.length, 0, 'phản hồi của nhân vật cũ không áp lên nhân vật mới');
  giu = null; dangChoi = null;
  console.log('PASS client chợ trời: dinhGia u/n/gia, mua + thuHoi theo id, ds -> it/mua/chủ sạp, tin của mình hiện "Bạn", giá vượt trần bị chặn, phản hồi cũ không vẽ đè');

}
