import assert from "node:assert/strict";
import { loadQc } from "../src/phong/qc-storage.js";

const rows = new Map([
  ["qc:actorView:7:0", { v: 2, type: "actorView", value: { id: "7:0" } }],
  ["qc:receiptState:source", { v: 2, type: "receiptState", value: { u: 0 } }],
]);
const ph = {
  state: { storage: { list: async () => rows } },
  socks: new Set(),
};

await loadQc(ph);
assert.ok(ph.qcLoaded, "loadQc phải hoàn tất");
assert.equal(ph.qc?.size ?? 0, 0, "không được dựng state từ row v2");
assert.equal(ph.qcCho?.size ?? 0, 0);
console.log("PASS archive bỏ qua row v2 của main thay vì crash");
