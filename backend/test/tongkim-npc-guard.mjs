// GO-C1 — Tống Kim: đòn vào NPC phải đúng phe địch và trong tầm vị trí MÁY CHỦ.
// Trước đây client sửa có thể đứng ở doanh mình, gửi tkd.d nhắm Nguyên Soái địch và cộng điểm/kết trận.
import assert from "node:assert/strict";
import { kiemTraDonNpc, TAM_DANH_NPC } from "../src/phong/tongkim.js";

const NPC = (id, phe, x, y) => [id, phe, 1, 631, 100, 60000, 800, 1200, 300, 220, x, y];
const ph = {
  bi: [NPC(11, 0, 1000, 1000), NPC(12, 1, 5000, 5000)],
  vt: new Map([["gan", { x: 1050, y: 1000 }], ["xa", { x: 1000, y: 9000 }]]),
};
const sock = (ten) => ({ ten, viTri: { x: 5050, y: 5000, z: 380 }, tkActor: { x: 0, y: 0 } });

// Phe Tống (0) đánh NPC Kim (id 12) đứng gần (vị trí D1).
assert.equal(kiemTraDonNpc(ph, { ten: "xa", viTri: { x: 1000, y: 9000, z: 380 } }, 12, 0).ok, false, "D1 xa phải bị chặn");
assert.equal(kiemTraDonNpc(ph, sock("gan"), 12, 0).ok, true, "D1 gần NPC Kim phải được đánh");

// Đánh NPC phe mình: chặn.
assert.equal(kiemTraDonNpc(ph, sock("gan"), 11, 0).ok, false);
assert.equal(kiemTraDonNpc(ph, sock("gan"), 11, 0).lyDo, "danh-phe-minh");

// Chưa chọn phe: chặn.
assert.equal(kiemTraDonNpc(ph, sock("gan"), 12, -1).ok, false);
assert.equal(kiemTraDonNpc(ph, sock("gan"), 12, 5).lyDo, "chua-chon-phe");

// Không có vị trí D1: chặn cả khi cache ph.vt/tkActor "gần" (fail-closed).
const khongVt = { bi: ph.bi, vt: new Map([["mo", { x: 5050, y: 5000 }]]) };
assert.equal(kiemTraDonNpc(khongVt, { ten: "mo", tkActor: { x: 5050, y: 5000 } }, 12, 0).lyDo, "khong-vi-tri");

// id không tồn tại: chặn.
assert.equal(kiemTraDonNpc(ph, sock("gan"), 999, 0).lyDo, "khong-co-npc");

// Biên tầm: đúng 1200 cho qua, hơn 1200 chặn (khoảng cách có hệ số y×2 như bản đồ).
assert.equal(kiemTraDonNpc(ph, { ten: "bien", viTri: { x: 5000 + TAM_DANH_NPC, y: 5000, z: 380 } }, 12, 0).ok, true, "đúng tầm cho qua");
assert.equal(kiemTraDonNpc(ph, { ten: "bien", viTri: { x: 5000 + TAM_DANH_NPC + 1, y: 5000, z: 380 } }, 12, 0).ok, false, "quá tầm phải chặn");
// D1 thắng cache ph.vt cũ: không lách được bằng cách nối lại socket.
ph.vt.set("doi", { x: 5050, y: 5000 });
const sockDoi = { ten: "doi", tkActor: { x: 5050, y: 5000 }, viTri: { x: 1000, y: 9000, z: 380 } };
assert.equal(kiemTraDonNpc(ph, sockDoi, 12, 0).ok, false, "D1 xa thì cache gần không cứu được");
ph.vt.set("moi", { x: 1000, y: 9000 });
const sockMoi = { ten: "moi", tkActor: { x: 1000, y: 9000 }, viTri: { x: 5050, y: 5000, z: 380 } };
assert.equal(kiemTraDonNpc(ph, sockMoi, 12, 0).ok, true, "D1 gần thì cache xa không chặn oan");
console.log("PASS tongkim-npc-guard: phe địch + trong tầm mới được đánh NPC, vị trí D1 thắng cache, không có vị trí thì bỏ đòn");

// Tích hợp tối thiểu: gọi method THẬT dungBaiWS (đọc D1 mỗi thông điệp) rồi kiểm đòn.
{
  const { makeDB } = await import("./d1shim.mjs");
  const { fileURLToPath } = await import("node:url");
  const { Phong } = await import("../src/phong/index.js");
  const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
  const hero = { name: "TKGuard", lvl: 100, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 380, x: 5050, y: 5000 }, srv: { vt: { z: 380, x: 5050, y: 5000, t: Date.now() } } };
  await db.batch([
    db.prepare("INSERT INTO users (ten, muoi, bam) VALUES (?,?,?)").bind("tkguard", "00", "00"),
    db.prepare("INSERT INTO characters (user_id, slot, data) VALUES (1, 0, ?)").bind(JSON.stringify(hero)),
  ]);
  const row = await db.prepare("SELECT id FROM characters WHERE user_id = 1 AND slot = 0").first();
  const p = Object.create(Phong.prototype);
  p.env = { DB: db };
  const sock = { uid: 1, o: 0, ten: "TKGuard", characterId: row.id, zone: 380, roomZone: 380, closed: false };
  assert.equal(await p.dungBaiWS(sock, true), true, "dungBaiWS phải qua");
  assert.deepEqual(sock.viTri, { x: 5050, y: 5000, z: 380 }, "vị trí lấy từ D1");
  const ph2 = { bi: [NPC(12, 1, 5000, 5000)] };
  assert.equal(kiemTraDonNpc(ph2, sock, 12, 0).ok, true, "D1 gần: đánh được");
  // D1 đổi sang xa: lần đọc sau phải cập nhật và đòn bị chặn (cache cũ không cứu).
  const h2 = { ...hero, viTri: { z: 380, x: 1000, y: 9000 } };
  await db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE id = ?").bind(JSON.stringify(h2), row.id).run();
  assert.equal(await p.dungBaiWS(sock, true), true);
  assert.equal(kiemTraDonNpc(ph2, sock, 12, 0).ok, false, "D1 xa: chặn dù cache trước đó gần");
  // refreshCombat=false không ghi đè vị trí mới.
  const truoc = { ...sock.viTri };
  const h3 = { ...hero, viTri: { z: 380, x: 1, y: 1 } };
  await db.prepare("UPDATE characters SET data = ?, ver = ver + 1 WHERE id = ?").bind(JSON.stringify(h3), row.id).run();
  assert.equal(await p.dungBaiWS(sock, false), true);
  assert.deepEqual(sock.viTri, truoc, "refreshCombat=false không đổi vị trí");
  console.log("PASS dungBaiWS → kiemTraDonNpc: D1 cập nhật vị trí, cache cũ không cứu, refreshCombat=false giữ nguyên");
}
