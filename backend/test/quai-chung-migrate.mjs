import assert from "node:assert/strict";
import { QUAI_CHUNG } from "../src/phong/quai-chung.js";
import { qcEvent } from "../src/phong/qc-storage.js";
import { docJson } from "../../tools/chuan-hoa/lib.mjs";
const profile = docJson("backend/src/quai-chung-config.json").zones[319], source = docJson("backend/src/npc-series.json").values;
const tpl = profile.normal[0], se = 0; // Server source for 319/588 is series 0 (native record).
function storage() {
  const rows = new Map(), row = (type, value) => ({ v: 1, type, zone: 319, value });
  rows.set("qc:meta:319", row("meta", { seq: 3, t: 100, bossCredit: 0 }));
  for (const [u, id, lvl, boss] of [[1, tpl, 125, 0], [2, profile.boss, 125, 1], [3, tpl, 75, 0]]) rows.set(`qc:mob:319:${u}`, row("mob", { u, tpl: id, lvl, se: u===3?se:source[id], boss, hp: 200, hpMax: 1000, dmg: [["account", 800]], rewardOwners: [] }));
  rows.set("qc:reward:account", { v: 1, type: "reward", value: { account: "account", entry: { kn: 100, tin: ["earned"], _published: true } } });
  return { rows, fail: false, alarm: null, async list() { return structuredClone(this.rows); },
    async transaction(fn) {
      const next = structuredClone(this.rows); let alarm = this.alarm;
      await fn({ put: async (k, v) => next.set(k, structuredClone(v)), delete: async k => next.delete(k), setAlarm: async at => { alarm = at; }, deleteAlarm: async () => { alarm = null; } });
      if (this.fail) throw new Error("storage-failed");
      this.rows = next; this.alarm = alarm;
    } };
}
function room(store) {
  const sent = [], sock = { ten: "Owner", zone: 319, ws: { send: m => sent.push(JSON.parse(m)) } };
  return { state: { storage: store }, socks: new Set([sock]), env: {}, sent, sock };
}
const store = storage(), ph = room(store);
store.fail = true;
await assert.rejects(qcEvent(ph, () => QUAI_CHUNG.vao(ph, ph.sock, 319)), /storage-failed/);
assert.equal(ph.sent.length, 0, "không phát trạng thái migration trước khi lưu thành công");
assert.ok(store.rows.has("qc:mob:319:1")); assert.ok(store.rows.has("qc:mob:319:2"));
store.fail = false;
await qcEvent(ph, () => QUAI_CHUNG.vao(ph, ph.sock, 319));
assert.ok(!store.rows.has("qc:mob:319:1")); assert.ok(!store.rows.has("qc:mob:319:2")); assert.ok(store.rows.has("qc:mob:319:3"));
assert.equal(ph.sent.length, 1); assert.deepEqual(ph.sent[0].p.q.map(r => r[0]), [3]);
assert.equal(ph.qc.get(319).seq, 4); assert.equal(ph.qc.get(319).bossCredit, profile.bossEvery);
assert.equal(ph.qcCho.get("account").kn, 100);
const restarted = room(store);
await qcEvent(restarted, () => QUAI_CHUNG.vao(restarted, restarted.sock, 319));
const restored = restarted.qc.get(319);
assert.equal(restored.seq, 4); assert.equal(restored.bossCredit, profile.bossEvery, "restart không hoàn credit thêm lần nữa");
assert.equal(restored.mobs.get(3).hp, 200); assert.equal(restored.mobs.get(3).se, se); assert.equal(restored.mobs.get(3).dmg.get("account"), 800);
assert.equal(restarted.qcCho.get("account").kn, 100);
console.log("Migration bãi chung: storage lỗi rollback/không phát sớm, retry/cold-restart không hồi quái cũ/nhân credit/mất thưởng đạt");
