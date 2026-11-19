import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => fs.readFileSync(root + p, "utf8");
const css = read("src/game/ui-v5.css");
const main = read("src/game/main.js");
const html = read("index.html");

for (const id of ["s-load", "s-login", "s-select", "s-server", "s-create"]) {
  assert.ok(html.includes(`id="${id}"`), "index.html thiếu màn " + id);
}
for (const id of ["lg-form", "lg-name", "lg-pass", "lg-err", "lg-ok", "cs-row", "sv-ok", "cc-ok", "cc-err", "cc-name"]) {
  assert.ok(html.includes(`id="${id}"`), "index.html thiếu control " + id);
}

assert.match(css, /body\.ui-v5 #s-login, body\.ui-v5 #s-select, body\.ui-v5 #s-server, body\.ui-v5 #s-create/, "thiếu theme entry V5");
assert.match(css, /body\.ui-v5 #s-login \{\s*background-image: linear-gradient\(rgba\(var\(--v5-panel-rgb\), \.9\)/, "thiếu scrim V5 cho đăng nhập (phải dùng --v5-panel-rgb)");
assert.match(css, /body\.ui-v5 :is\(#s-login, #s-select, #s-server, #s-create\) \.entry-frame[\s\S]*border-radius: var\(--v5-r\)/, "thiếu khung entry V5");
assert.match(css, /body\.ui-v5 :is\(#s-login, #s-select, #s-server, #s-create\) \.entry-btn\.primary[\s\S]*background: var\(--v5-gold\)/, "thiếu nút primary V5");
assert.match(css, /body\.ui-v5 #s-select \.cs-slot\[aria-pressed="true"\]/, "thiếu trạng thái chọn nhân vật V5");
assert.match(css, /body\.ui-v5 #s-server \.sv-list > \.on/, "thiếu trạng thái chọn máy chủ V5");
assert.match(css, /body\.ui-v5 #s-create \.cc-err/, "thiếu trạng thái lỗi tạo nhân vật");
assert.match(css, /body\.ui-v5 #s-load \.box/, "thiếu màn chờ V5");

assert.match(main, /Net\.login\(ten, mk\)/, "entry phải giữ Net.login");
assert.match(main, /Net\.create\(slot, h\)/, "entry phải giữ Net.create");
assert.match(main, /Đang đăng nhập…/, "thiếu pending đăng nhập");
assert.match(main, /\$\("#cc-ok"\)\.disabled = true; \$\("#cc-err"\)\.textContent = "";/, "pending tạo phải khóa nút + xóa lỗi");
assert.match(main, /if \(\$\("#cc-ok"\)\.disabled\) return;/, "ok() phải chặn khi nút đang khóa");
assert.match(main, /catch \(e\) \{ if \(e\.ma !== "het-phien"\) \{ \$\("#cc-err"\)\.textContent = e\.message; \$\("#cc-ok"\)\.disabled = false;/, "lỗi phải trả nút về trạng thái cũ trước khi xét hết phiên");
assert.match(main, /if \(e\.ma !== "het-phien"\)/, "phải giữ xử lý hết phiên");

console.log("V5 entry: E01–E07 restyle, pending đăng nhập/tạo nhân vật, giữ Net.login/Net.create và ID form");
