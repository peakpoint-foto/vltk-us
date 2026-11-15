import assert from "node:assert/strict";
import { Lua } from "../../tools/chuan-hoa/lua.mjs";
import { docPc, docJson } from "../../tools/chuan-hoa/lib.mjs";
import { sourceLetters } from "../../tools/chuan-hoa/so-nhap-thu.mjs";
import { moThuSoNhap, LETTER_BRANCHES } from "../src/so-nhap-thu.js";
const source = sourceLetters(); assert.deepEqual(LETTER_BRANCHES, source.branches);
const catalog = docJson("assets/data/ky-tran-cac.json").items;
for (const [k, value] of Object.entries(source.items)) assert.deepEqual(catalog[k], value);
for (const branch of LETTER_BRANCHES) {
  const tasks = { 1000: 440, [branch.progress]: 10 }, outputs = [], L = new Lua();
  for (const [name, fn] of Object.entries({ Include: () => {}, nt_getCamp: () => 0,
    nt_getTask: (id) => tasks[id] || 0, nt_setTask: (id, value) => { tasks[id] = value; },
    AddItem: (g, d, p) => outputs.push(`ms:${p}`), AddEventItem: (d) => outputs.push(`qk:${d}`) })) L.G.set(name, { js: fn });
  L.run(docPc("script/item/pack.lua")); assert.equal(L.call("main", []), 0);
  const h = { name: "Test", bag: [{ u: 1, k: "ms:131", n: 1 }], taskPc: { 1000: 440, [branch.progress]: 10 } };
  const opened = moThuSoNhap(h, h.bag[0]); assert.deepEqual(opened.taskPc, tasks); assert.deepEqual(opened.bag.map((b) => b.k), outputs);
  assert.equal(h.bag[0].k, "ms:131", "chuẩn bị patch không sửa hero gốc");
  const next = { ...h, ...opened }, letter = next.bag.find((b) => b.k === branch.letter);
  const read = moThuSoNhap(next, letter); assert.equal(read.taskPc[branch.progress], 30); assert.equal(read.taskPc[branch.main], 10);
  assert.equal(read.bag.length, 1); assert.equal(read.bag[0].k, branch.event); assert.ok(read.letter.includes("Long Ngũ"));
  const full = { ...h, bag: [h.bag[0], ...Array.from({ length: 59 }, (_, i) => ({ k: "potion:1", n: 1, u: i + 10 }))] };
  assert.ok(moThuSoNhap(full, full.bag[0]).error); assert.equal(full.taskPc[branch.progress], 10); assert.equal(full.bag.length, 60);
  const boundary = { ...h, bag: full.bag.slice(0, 59) };
  const fits = moThuSoNhap(boundary, boundary.bag[0]); assert.equal(fits.bag.length, 60); assert.equal(fits.taskPc[branch.progress], 20);
  const inactive = { ...h, bag: [{ u: 1, k: branch.letter, n: 1 }], taskPc: { [branch.progress]: 30, [branch.main]: 25 } };
  const consumed = moThuSoNhap(inactive, inactive.bag[0]); assert.deepEqual(consumed.bag, []); assert.equal(consumed.letter, null); assert.deepEqual(consumed.taskPc, inactive.taskPc);
}
assert.ok(moThuSoNhap({ bag: [{ u: 1, k: "ms:131", n: 1 }] }, { u: 1, k: "ms:131" }).error);
console.log("Túi/thư:7catalog nguồn,3nhánh packLua/read, rollback túi đầy đạt");
