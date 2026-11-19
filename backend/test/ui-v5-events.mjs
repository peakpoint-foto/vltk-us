import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => fs.readFileSync(root + p, "utf8");
const css = read("src/game/ui-v5.css");
const tk = read("src/game/tongkim.js");
const wins = read("src/game/windows.js");
const vadoi = read("src/game/vadoi.js");
const daTau = read("src/game/da-tau-ui.js");

for (const sel of ["#tktt", "#tkls", "#tkcb-nut", "#tkcb.b", "#tkkq.b", "#phkq"]) {
  assert.ok(css.includes("body.ui-v5 " + sel), "ui-v5.css thiếu skin " + sel);
}
assert.match(css, /body\.ui-v5 #tkls \.thanh i \{ background: linear-gradient\(90deg, var\(--v5-danger\), var\(--v5-gold\)\)/, "thiếu thanh LIÊN SÁT V5 (phải dùng --v5-danger)");
assert.match(css, /data-w5="btgkq"\] \.bk-o/, "thiếu ô thưởng boss V5");
assert.match(css, /body\.ui-v5 #tkkq\.b \.oT \{[\s\S]*border-radius: 6px/, "thiếu ô quà Tống Kim V5");

assert.match(tk, /id = "tkls"/, "tongkim.js phải giữ bảng LIÊN SÁT #tkls");
assert.match(tk, /id = "tktt"/, "tongkim.js phải giữ bảng gọn #tktt");
assert.match(tk, /classList\.contains\("on"\)/, "tongkim.js phải giữ trạng thái on");
assert.match(wins, /ketQuaBoss\(ds\)/, "windows.js phải giữ ketQuaBoss");
assert.match(wins, /W\.M\.btgkq = W\.M\.btgkq \|\| W\.M\.xephang/, "ketQuaBoss phải dùng khung xếp hạng");
assert.match(wins, /bk-o/, "thiếu ô thưởng boss");
assert.match(vadoi, /export const VaDoi/, "vadoi.js phải giữ VaDoi");
assert.match(daTau, /export function daTauMenu/, "da-tau-ui.js phải giữ daTauMenu");

console.log("V5 events: Tống Kim #tktt/#tkls/#tkcb/#tkkq/#phkq, kết quả boss btgkq, Vượt Ải/Dã Tẩu giữ nguyên");
