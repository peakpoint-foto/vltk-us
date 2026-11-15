import assert from "node:assert/strict";
import { NpcDialog } from "../../src/game/npcdlg.js";

function dialog(join) {
  const d = Object.create(NpcDialog.prototype), acts = [], messages = [];
  const node = { t: "act", acts: [["SetFaction", "shaolin"], ["SetCamp", 1], ["SetRank", 1], ["learn", 70], ["Msg2Player", "Đã nhập phái"]] };
  Object.assign(d, { W: { get: () => ({ hide() {}, el: {} }) }, api: { join, fn: () => null, hero: () => ({ name: "Test" }), msg: (s) => messages.push(s) },
    cur: { npc: { name: "Tiếp dẫn" }, n: { nodes: { go: node } } }, act: (a) => acts.push(a) });
  return { d, acts, messages };
}
const flush = () => new Promise((r) => setImmediate(r));
let resolve, calls = 0;
const pending = new Promise((r) => { resolve = r; });
const a = dialog(() => { calls++; return pending; });
a.d.show("go"); a.d.show("go"); await flush();
assert.equal(calls, 1); assert.deepEqual(a.acts, [], "không chào thành công hoặc đổi phái trước khi máy chủ nhận");
resolve({}); await flush();
assert.deepEqual(a.acts, [["Msg2Player", "Đã nhập phái"]], "không chạy lại SetFaction/Camp/Rank/learn bằng client");
const b = dialog(() => Promise.reject(new Error("Sai hệ")));
b.d.show("go"); await flush();
assert.deepEqual(b.acts, []); assert.deepEqual(b.messages, ["Sai hệ"]); assert.equal(b.d.cur, null);
let finish;
const c = dialog(() => new Promise((r) => { finish = r; }));
c.d.show("go"); await flush();
const different = { npc: { name: "NPC khác" }, n: { nodes: {} } }; c.d.cur = different;
finish({}); await flush(); assert.equal(c.d.cur, different); assert.deepEqual(c.acts, [], "không mở lời thoại cũ khi đã đổi NPC");
console.log("OK  hội thoại nhập phái chờ máy chủ, chặn bấm lặp và xử lý thất bại/đổi NPC");
