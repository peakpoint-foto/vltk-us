// Q1: sendQc không được ném khi socket đã đóng. Q2: dòng vượt 96 KB phải báo rõ key + bytes.
// Kèm phép đo: trần thiết kế hiện tại (256 tài khoản × khoá ≤64 ký tự) nằm dưới 96 KB.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {sendQc} from "../src/phong/qc-storage.js";

let pass = 0;
const ok = m => { pass++; console.log("PASS", m); };

// 1) sendQc với socket ném lỗi (đã đóng) không được ném ra ngoài.
const phong = {};
let sent = 0;
assert.doesNotThrow(() => sendQc(phong, {ws: {send() { throw Error("closed"); }}}, "x"));
assert.equal(sent, 0);
ok("sendQc: socket đóng không ném");

// 2) Có outbox thì chỉ xếp hàng, không gửi.
{
  const p = {qcOutbox: []};
  const sock = {ws: {send() { sent++; }}};
  sendQc(p, sock, "m");
  assert.equal(p.qcOutbox.length, 1);
  assert.equal(sent, 0);
  ok("sendQc: có outbox thì xếp hàng");
}

// 3) Trần dòng: 256 tài khoản × khoá 64 ký tự + owner vẫn dưới 96 KB.
{
  const key = i => ("a".repeat(60) + String(i).padStart(4, "0")).slice(0, 64);
  const owner = {uid: 1, o: 0, characterId: 123456};
  const mob = {
    u: 1, hp: 5, hpMax: 5,
    dmg: Array.from({length: 256}, (_, i) => [key(i), 5_000_000]),
    rewardOwners: Array.from({length: 256}, (_, i) => [key(i), owner]),
  };
  const bytes = new TextEncoder().encode(JSON.stringify({v: 1, type: "mob", zone: 19, value: mob})).byteLength;
  console.log("    worst-case mob row bytes =", bytes);
  assert.ok(bytes < 96 * 1024, "256 tài khoản phải dưới 96 KB, đang " + bytes);
  ok("trần thiết kế (256 tài khoản × 64 ký tự) dưới 96 KB");
}

// 4) Nguồn: thông báo lỗi phải kèm key + bytes (chẩn đoán), không đổi sang cắt dữ liệu.
{
  const src = readFileSync(new URL("../src/phong/qc-storage.js", import.meta.url), "utf8");
  assert.match(src, /qc-storage-row-too-large '\+key\+' bytes='\+bytes/, "lỗi phải kèm key + bytes");
  ok("save(): lỗi quá cỡ nêu key + bytes");
}

console.log(`qc-storage-row-guard: ${pass} PASS`);
