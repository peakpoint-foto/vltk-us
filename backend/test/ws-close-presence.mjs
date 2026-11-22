// P2: đóng WebSocket phải dọn hiện diện ngay (trước đây chỉ donRac sau 120 s).
// Chỉ xoá khi bản ghi còn đúng của socket này và không còn socket sống khác cùng nhân vật/bãi.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Phong} from "../src/phong/index.js";

const src = readFileSync(new URL("../src/phong/index.js", import.meta.url), "utf8");
let pass = 0;
const ok = m => { pass++; console.log("PASS", m); };

// Dây nối: cleanup() phải gọi roiNguoi.
assert.match(src, /detach\(\);\s*\/\/[^\n]*\n\s*this\.roiNguoi\(sock\);/, "cleanup phải gọi roiNguoi");
ok("cleanup() gọi roiNguoi(sock)");

const room = () => new Phong({waitUntil() {}, storage: {}}, {REALM_COMPAT: "1"});
const sock = (o = 0, characterId = 7, uid = 1, ten = "AnhHung", zone = 19) =>
  ({uid, o, characterId, ten, zone, closed: false});

// 1) Socket đóng, không còn ai → xoá hiện diện.
{
  const r = room(), s = sock();
  r.nguoi.set("AnhHung", {uid: 1, o: 0, characterId: 7, zone: 19, s: null, luc: Date.now()});
  r.socks.add(s); s.closed = true; r.socks.delete(s);
  assert.equal(r.roiNguoi(s), 1);
  assert.equal(r.nguoi.has("AnhHung"), false);
  ok("xa: socket đóng, không còn kết nối khác → xoá hiện diện");
}

// 2) Còn socket sống khác cùng nhân vật/bãi → giữ.
{
  const r = room(), s = sock(), other = sock();
  r.nguoi.set("AnhHung", {uid: 1, o: 0, characterId: 7, zone: 19, s: null, luc: Date.now()});
  r.socks.add(other);
  assert.equal(r.roiNguoi(s), 0);
  assert.equal(r.nguoi.has("AnhHung"), true);
  ok("giữ: còn socket sống khác cùng nhân vật/bãi");
}

// 3) Bản ghi thuộc nhân vật MỚI (characterId khác) → không xoá (bảo vệ luật join muộn).
{
  const r = room(), s = sock(0, 7);
  r.nguoi.set("AnhHung", {uid: 1, o: 0, characterId: 9, zone: 19, s: null, luc: Date.now()});
  assert.equal(r.roiNguoi(s), 0);
  assert.equal(r.nguoi.has("AnhHung"), true);
  ok("giữ: bản ghi là của nhân vật mới (characterId lớn hơn)");
}

// 4) uid/ô lệch → không xoá.
{
  const r = room(), s = sock(1, 7, 2);
  r.nguoi.set("AnhHung", {uid: 1, o: 0, characterId: 7, zone: 19, s: null, luc: Date.now()});
  assert.equal(r.roiNguoi(s), 0);
  ok("giữ: bản ghi không thuộc socket (uid/ô lệch)");
}

console.log(`ws-close-presence: ${pass} PASS`);
