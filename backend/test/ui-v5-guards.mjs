import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => fs.readFileSync(root + p, "utf8");
const css = read("src/game/ui-v5.css");
const hud = read("src/game/hud.js");
const dt = read("src/game/dienthoai.js");
const gd = read("src/game/gd-hang.js");
const tools = read("tools/ui-v5-matrix.mjs");

assert.doesNotMatch(css, /font(-size)?:[^;]*\b(9|10|11)px/, "ui-v5.css còn chữ < 12px");
const gold = (css.match(/var\(--v5-gold\)/g) || []).length;
assert.ok(gold <= 65, `ngân sách vàng vượt ngưỡng ratchet: ${gold} > 65`);
assert.match(gd, /export const GD_HANG = 54;/, "GD_HANG phải 54");
assert.match(css, /height: 54px !important/, "CSS hàng giao dịch phải 54px khớp GD_HANG");
assert.match(hud, /const cv = Math\.max\(0, Math\.min\(Number\(v\) \|\| 0, Number\(mx\) \|\| 0\)\)/, "PC phải clamp nhãn thanh");
assert.match(dt, /const kep = \(v, mx\) =>/, "mobile phải clamp nhãn thanh");
assert.match(hud, /\(Thịt tươi\|Tiến độ\|Hôm nay\)\(\?=\$\|\[\\s:\]\)/, "regex tiến độ tiếng Việt phải đúng");
assert.doesNotMatch(dt, /\|\| \(s && s\.querySelector\("img\.jw-icon"\) \? s : null\);/, "monKeo không được trả boolean");
assert.doesNotMatch(tools, /QaV5Staging#2026/, "không được hard-code mật khẩu QA");
console.log("V5 guards: font≥12, gold ≤65, list-view 54, clamp, regex, không secret");
