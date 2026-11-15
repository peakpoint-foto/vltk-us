import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {filterFunctionalNpcs} from '../../src/game/npc-functions.js';
const main = fs.readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const maps = JSON.parse(fs.readFileSync(new URL("../../assets/data/mapnpcs.json", import.meta.url), "utf8"));
const npc = maps.maps[37].talk.find((n) => n.script.endsWith("汴京_路人11傅南冰对话.lua")); assert.ok(npc);
// Chạy chính phép đổi NPC và handler đang dùng trong main, không dựng handler giả.
function code(name) { const start = main.indexOf(name); assert.ok(start >= 0); return main.slice(start, main.indexOf("\n}\n", start) + 3); }
const calls = [], messages = [], dialogs = [];
const h = { slot: 0, taskPc: { 1002: 10 } };
const context = vm.createContext({ hero: h, zone: { id: 37, map: "c37" }, world: { refreshStats() {} },
  P: { maps: { maps: { c37: { client: { id: 37, region: [100, 90] } } }, scale: 1 }, mapNpcs: maps, npcThem: { maps: {} }, hud: { msg: (s) => messages.push(s) } },
  laPh: () => false, laTk: () => false, filterFunctionalNpcs,
  Net: { flush: async () => calls.push("flush"), longKhi: async (slot, body) => { calls.push(body); return { text: "Thư Long Ngũ", options: [["Kết thúc đối thoại", "tra"]], nv: { taskPc: { 1002: 20 } } }; } },
  NPCD: { choose: (...args) => dialogs.push(args) }, applyServer: (j) => Object.assign(h, j.nv) });
vm.runInContext(code("function zoneNpcs(") + "\n" + code("async function longKhiGoi("), context);
const converted = vm.runInContext("zoneNpcs(zone)", context).find((n) => n.script === npc.script);
assert.ok(converted); assert.equal(converted.tpl, undefined);
context.n = converted;
const hook = main.split("\n").find((line) => line.includes("汴京_路人11傅南冰对话.lua") && line.includes("return longKhiGoi()")); assert.ok(hook);
const click = () => vm.runInContext(`(async()=>{${hook}})()`, context);
await click(); assert.equal(calls[0], "flush"); assert.equal(calls[1].npc, "funanbing"); assert.equal(dialogs.length, 1); assert.equal(messages.length, 0);
await dialogs[0][3][0][1](); await new Promise((r) => setImmediate(r)); assert.equal(calls[3].viec, "tra"); assert.equal(calls[3].buoc, 20);
let finish; context.Net.longKhi = () => new Promise((resolve) => { finish = resolve; });
const pending = click(); await new Promise((r) => setImmediate(r)); context.hero = { slot: 1 };
finish({ text: "stale", options: [], nv: { taskPc: { 1002: 30 } } }); await pending;
assert.equal(dialogs.length, 2, "không hiện thư/cập nhật nhân vật sau khi chuyển nhân vật");
context.hero = h; context.zone = { id: 176 }; const count = calls.length; await click(); assert.equal(calls.length, count);
const extra = JSON.parse(fs.readFileSync(new URL("../../assets/data/npc-them.json", import.meta.url), "utf8"));
const full = JSON.parse(fs.readFileSync(new URL("../../assets/web/map/full/index.json", import.meta.url), "utf8"));
context.P.maps.maps.c162 = full.maps.c162; context.P.npcThem = extra; context.zone = { id: 162, map: "c162" }; h.taskPc = { 1001: 10 };
context.Net.longKhi = async (slot, body) => { calls.push(body); return { text: "Mạc Sầu nhận thư", options: [["Kết thúc đối thoại", "tra"]], nv: { taskPc: { 1001: 20 } } }; };
context.n = vm.runInContext("zoneNpcs(zone)", context).find(n => n.script === "s1:mochou"); assert.ok(context.n);
const mcHook = main.split("\n").find(line => line.includes('n.script === "s1:mochou"') && line.includes("return longKhiGoi")); assert.ok(mcHook);
await vm.runInContext(`(async()=>{${mcHook}})()`, context); assert.equal(calls.at(-1).npc, "mochou");
await dialogs.at(-1)[3][0][1](); await new Promise(r => setImmediate(r)); assert.equal(calls.at(-1).npc, "mochou"); assert.equal(calls.at(-1).buoc, 20);
console.log("Long Khí UI: NPC nguồn qua zoneNpcs mở được thoại, callback đúng bước, bỏ response khác nhân vật/map");
