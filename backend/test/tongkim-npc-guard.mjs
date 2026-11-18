// GO-C1 — Tống Kim: đòn vào NPC phải đúng phe địch và trong tầm vị trí MÁY CHỦ.
// Trước đây client sửa có thể đứng ở doanh mình, gửi tkd.d nhắm Nguyên Soái địch và cộng điểm/kết trận.
import assert from "node:assert/strict";
import { kiemTraDonNpc, TAM_DANH_NPC } from "../src/phong/tongkim.js";

const NPC = (id, phe, x, y) => [id, phe, 1, 631, 100, 60000, 800, 1200, 300, 220, x, y];
const ph = {
  bi: [NPC(11, 0, 1000, 1000), NPC(12, 1, 5000, 5000)],
  vt: new Map([["gan", { x: 1050, y: 1000 }], ["xa", { x: 1000, y: 9000 }]]),
};
const sock = (ten) => ({ ten, tkActor: { x: 0, y: 0 } });

// Phe Tống (0) đánh NPC Kim (id 12) đứng gần.
assert.equal(kiemTraDonNpc(ph, sock("gan"), 12, 0).ok, false, "xa NPC Kim phải bị chặn");
ph.vt.set("gan", { x: 5050, y: 5000 });
assert.equal(kiemTraDonNpc(ph, sock("gan"), 12, 0).ok, true, "gần NPC Kim phải được đánh");

// Đánh NPC phe mình: chặn.
assert.equal(kiemTraDonNpc(ph, sock("gan"), 11, 0).ok, false);
assert.equal(kiemTraDonNpc(ph, sock("gan"), 11, 0).lyDo, "danh-phe-minh");

// Chưa chọn phe: chặn.
assert.equal(kiemTraDonNpc(ph, sock("gan"), 12, -1).ok, false);
assert.equal(kiemTraDonNpc(ph, sock("gan"), 12, 5).lyDo, "chua-chon-phe");

// Không có vị trí máy chủ: chặn (không cho bắn mù).
const khongVt = { bi: ph.bi, vt: new Map() };
assert.equal(kiemTraDonNpc(khongVt, { ten: "mo", tkActor: null }, 12, 0).lyDo, "khong-vi-tri");

// id không tồn tại: chặn.
assert.equal(kiemTraDonNpc(ph, sock("gan"), 999, 0).lyDo, "khong-co-npc");

// Biên tầm: đúng 1200 cho qua, hơn 1200 chặn (khoảng cách có hệ số y×2 như bản đồ).
ph.vt.set("bien", { x: 5000 + TAM_DANH_NPC, y: 5000 });
assert.equal(kiemTraDonNpc(ph, sock("bien"), 12, 0).ok, true, "đúng tầm cho qua");
ph.vt.set("bien", { x: 5000 + TAM_DANH_NPC + 1, y: 5000 });
assert.equal(kiemTraDonNpc(ph, sock("bien"), 12, 0).ok, false, "quá tầm phải chặn");
// Vị trí D1 mới nhất (sock.viTri) thắng cache ph.vt cũ: không lách được bằng cách nối lại socket.
ph.vt.set("doi", { x: 5050, y: 5000 });
const sockDoi = { ten: "doi", tkActor: { x: 5050, y: 5000 }, viTri: { x: 1000, y: 9000, z: 380 } };
assert.equal(kiemTraDonNpc(ph, sockDoi, 12, 0).ok, false, "D1 xa thì cache gần không cứu được");
ph.vt.set("moi", { x: 1000, y: 9000 });
const sockMoi = { ten: "moi", tkActor: { x: 1000, y: 9000 }, viTri: { x: 5050, y: 5000, z: 380 } };
assert.equal(kiemTraDonNpc(ph, sockMoi, 12, 0).ok, true, "D1 gần thì cache xa không chặn oan");
console.log("PASS tongkim-npc-guard: phe địch + trong tầm mới được đánh NPC, vị trí D1 thắng cache, không có vị trí thì bỏ đòn");
