// Một nhân vật chỉ được có một kết nối WebSocket sống.
// Trước đây `phong/index.js` so `characterId > sock.characterId` nên hai tab cùng nhân vật vẫn vào được;
// sửa sang so danh sách socket đang mở (bỏ qua socket vừa đóng để vào lại được sau mất mạng).
import assert from "node:assert/strict";
import {Phong} from "../src/phong/index.js";
import {taoHeroMoi} from "../src/hero-moi.js";

let pass = 0;
const ok = m => { pass++; console.log("PASS", m); };

const heroes = {
  0: {...taoHeroMoi(0, {name: "MotTab", sex: "m", series: 0}).hero, viTri: {z: 19, x: 100, y: 100}},
  1: {...taoHeroMoi(1, {name: "NhanVatHai", sex: "m", series: 0}).hero, viTri: {z: 19, x: 120, y: 100}},
};
const ids = {0: 7, 1: 8};
const db = {
  prepare: () => ({
    bind: (uid, slot) => ({
      first: async () => {
        const hero = heroes[Number(slot)];
        return hero ? {id: ids[Number(slot)], data: JSON.stringify(hero), ver: 1} : null;
      },
    }),
  }),
};
const env = {REALM_COMPAT: "1", DB: db};
const phong = new Phong({waitUntil() {}, storage: {}}, env);
const sock = (wsId, o) => ({uid: 1, o, zone: 19, roomZone: 19, wsId, closed: false});

// 1) Kết nối đầu tiên vào được.
const a = sock("ws-a", 0);
phong.socks.add(a);
assert.equal(await phong.vaoWS(a, {o: 0, zone: 19}), true);
ok("vaoWS: kết nối đầu tiên vào được");

// 2) Tab thứ hai cùng nhân vật bị từ chối (rồi socket đó đóng như close(1008) thật).
const b = sock("ws-b", 0);
phong.socks.add(b);
assert.equal(await phong.vaoWS(b, {o: 0, zone: 19}), false);
b.closed = true;
phong.socks.delete(b);
ok("vaoWS: tab thứ hai cùng nhân vật bị từ chối");

// 3) Cùng socket vào lại (gửi 'vao' lần nữa) vẫn được.
assert.equal(await phong.vaoWS(a, {o: 0, zone: 19}), true);
ok("vaoWS: cùng socket vào lại vẫn được");

// 4) Socket cũ đóng → kết nối mới vào lại được (mất mạng / tự nối lại).
a.closed = true;
phong.socks.delete(a);
const b2 = sock("ws-b2", 0);
phong.socks.add(b2);
assert.equal(await phong.vaoWS(b2, {o: 0, zone: 19}), true);
ok("vaoWS: sau khi socket cũ đóng, kết nối mới vào lại được");

// 5) Nhân vật khác (ô khác) không bị chặn.
const c = sock("ws-c", 1);
phong.socks.add(c);
assert.equal(await phong.vaoWS(c, {o: 1, zone: 19}), true);
ok("vaoWS: nhân vật ở ô khác vẫn vào được");

// 6) Join tới muộn của nhân vật đã bị thay không đè lên nhân vật mới (characterId lớn hơn).
b2.closed = true;
phong.socks.delete(b2);
ids[0] = 9;
const d = sock("ws-d", 0);
phong.socks.add(d);
assert.equal(await phong.vaoWS(d, {o: 0, zone: 19}), true);
ids[0] = 7;
const e = sock("ws-e", 0);
phong.socks.add(e);
assert.equal(await phong.vaoWS(e, {o: 0, zone: 19}), false);
ok("vaoWS: join muộn của nhân vật cũ (id nhỏ hơn) bị từ chối");

console.log(`ws-single-session: ${pass} PASS`);
