import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => fs.readFileSync(root + p, "utf8");
const wins = read("src/game/windows.js");
const css = read("src/game/ui-v5.css");

assert.match(wins, /hoi\(html, ok = "Xác nhận", huy = "Hủy bỏ"\) \{ return this\._hoiShow/, "hoi phải delegate _hoiShow");
assert.match(wins, /hoiV5\(kind, title, body, ok = "Đóng", huy = null\)/, "thiếu hoiV5");
assert.match(wins, /document\.body\.classList\.contains\("ui-v5"\)\) return this\.hoi/, "hoiV5 phải fallback hoi khi flag tắt");
assert.match(wins, /v5-state \$\{esc\(kind\)\}/, "thiếu markup v5-state");
assert.match(wins, /_hoiShow\(html, ok, huy, false\)/, "hoiV5 phải bỏ richText");
assert.match(wins, /rich \? richText\(html/, "_hoiShow phải giữ richText cho hoi cũ");
assert.match(wins, /bao\(html, nut = "Đóng"\) \{ return this\.hoi/, "bao phải giữ nguyên");

for (const k of ["error", "warning", "pending", "empty", "session", "revive", "loading", "rejected"]) {
  assert.ok(css.includes(".v5-state." + k + " .v5-state-title"), "thiếu state " + k);
}
for (const key of ["hoi", "info2", "msgsel", "describe"]) {
  assert.ok(css.includes('data-w5="' + key + '"'), "thiếu font state layer " + key);
}
assert.match(css, /data-w5="tienDo"/, "thiếu style tienDo");
assert.match(css, /\.v5-empty/, "thiếu utility empty");
assert.match(css, /\.v5-pending/, "thiếu utility pending");
assert.match(css, /\.v5-error/, "thiếu utility error");
assert.match(css, /\.v5-loading/, "thiếu utility loading");

console.log("V5 states: hoiV5 12 nhóm S02, info2/msgsel/describe/tienDo và utility empty/pending/error đạt");
