// M3: throwHeld không được đọc mù ItemDB.item(k).n — món có khoá lạ (không có trong ItemDB)
// từng làm hộp thoại vứt đồ ném TypeError. Phải có tên dự phòng và không còn `${x.n}`.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const src = readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8");
const start = src.indexOf("function throwHeld(");
const end = src.indexOf("function luat()", start);
assert.ok(start > 0 && end > start, "phải tìm thấy throwHeld");
const fn = src.slice(start, end);
let pass = 0;
const ok = m => { pass++; console.log("PASS", m); };

assert.ok(/const tenMon = \(x && x\.n\) \|\| H\.it\.k;/.test(fn), "throwHeld phải có tên dự phòng từ khoá món");
assert.ok(/\$\{tenMon\}/.test(fn), "hộp thoại phải dùng tenMon");
assert.ok(!/\$\{x\.n\}/.test(fn), "không còn đọc trực tiếp ${x.n}");
ok("throwHeld: tên món có dự phòng H.it.k, không còn ${x.n}");

assert.ok(/GW\.hoi\(/.test(fn), "vẫn phải mở hộp thoại xác nhận");
ok("throwHeld: vẫn mở hộp thoại xác nhận");

console.log(`throwheld-guard: ${pass} PASS`);
