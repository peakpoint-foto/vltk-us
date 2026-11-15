import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source = fs.readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const start = source.indexOf("function soNhapGoi("), code = source.slice(start, source.indexOf("\n}\n", start) + 3);
const calls = [], applied = [], dialogs = [], messages = [], actor = { slot: 0 };
let finish;
const context = vm.createContext({ hero: actor, world: null, Net: { soNhap: (slot, body) => { calls.push([slot, body]); return new Promise(r => { finish = r; }); } },
  applyServer: j => applied.push(j), NPCD: { choose: (...args) => dialogs.push(args) }, P: { hud: { msg: text => messages.push(text) } } });
vm.runInContext(code, context);
const response = { text: "Áo Long Ngũ", options: [["Nhận áo", "tra"]], nv: { taskPc: { 1000: 380 } } };
vm.runInContext('soNhapGoi("thoren")', context); context.hero = { slot: 1 }; finish(response);
await new Promise(r => setImmediate(r)); assert.equal(applied.length, 0); assert.equal(dialogs.length, 0);
context.hero = actor; vm.runInContext('soNhapGoi("thoren")', context); finish(response); await new Promise(r => setImmediate(r));
assert.equal(applied.length, 1); assert.equal(dialogs.length, 1);
const before = calls.length; context.hero = { slot: 1 }; dialogs[0][3][0][1](); assert.equal(calls.length, before, "callback hội thoại cũ không thao tác lên nhân vật mới");
context.hero = actor; context.Net.soNhap = () => Promise.reject(new Error("old-error"));
vm.runInContext('soNhapGoi("thoren")', context); context.hero = { slot: 1 }; await new Promise(r => setImmediate(r)); assert.equal(messages.length, 0);
console.log("Sơ nhập UI: bỏ response/callback/lỗi cũ sau đổi nhân vật, đúng nhân vật vẫn mở thoại đạt");
