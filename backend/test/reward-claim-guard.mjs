// M4: nhận thưởng nhiệm vụ phải áp TOÀN BỘ `j.hero` qua đường chuẩn (applyServer),
// không chỉ gán exp/lvl; và KHÔNG được gộp `j.nv` (trạng thái nhiệm vụ) vào hero.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {CharacterView} from "../../src/game/character-view.js";

const src = readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8");
const start = src.indexOf('if (loai === "nv") {');
const end = src.indexOf('if (loai === "vd")', start);
assert.ok(start > 0 && end > start, "phải tìm thấy nhánh nhận thưởng nhiệm vụ");
const block = src.slice(start, end);
let pass = 0;
const ok = m => { pass++; console.log("PASS", m); };

assert.ok(/applyServer\(\{ nv: j\.hero \}\)/.test(block), "phải áp j.hero qua applyServer");
assert.ok(!/hero\.exp = j\.hero\.exp/.test(block), "không còn gán tay exp/lvl");
assert.ok(!/Object\.assign\(hero, j\.nv\)/.test(block), "không gộp trạng thái nhiệm vụ vào hero");
ok("client: dùng applyServer({nv:j.hero}), không gán tay exp/lvl, không gộp j.nv");

// Payload {nv:heroPatch} phải qua được characterView (cid dùng chung).
const view = new CharacterView();
assert.equal(view.accepts({nv: {exp: 5, lvl: 9}}), true, "payload nv=hero phải qua được characterView");

// Ngữ nghĩa Object.assign(hero, j.hero): mọi trường được áp, không chỉ exp/lvl.
const hero = {exp: 0, lvl: 5};
const j = {hero: {exp: 100, lvl: 6, nvDaily: {nhan: 1}}, nv: {ten: "Diệt quái hôm nay", can: 10}};
Object.assign(hero, j.hero);
assert.equal(hero.exp, 100);
assert.equal(hero.lvl, 6);
assert.equal(hero.nvDaily.nhan, 1, "phải áp cả trường mới, không chỉ exp/lvl");
assert.equal(hero.ten, undefined, "trạng thái nhiệm vụ không được lẫn vào hero");
ok("ngữ nghĩa: Object.assign(hero, j.hero) áp đủ trường, tách khỏi j.nv");

console.log(`reward-claim-guard: ${pass} PASS`);
