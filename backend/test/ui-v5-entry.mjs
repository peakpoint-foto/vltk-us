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
assert.match(main, /Đang tạo…/, "thiếu pending tạo nhân vật");
assert.match(main, /const tra = \(\) => \{ dangTao = false; nutCC\.disabled = false;/, "pending tạo phải trả nút về trạng thái cũ");
assert.match(main, /if \(e\.ma !== "het-phien"\)/, "phải giữ xử lý hết phiên");
assert.match(main, /let dangTao = false;/, "thiếu cờ chặn gửi trùng");
assert.match(main, /if \(dangTao \|\| \$\("#cc-ok"\)\.disabled\) return;/, "ok() phải chặn khi đang tạo");
assert.match(main, /dangTao = true;/, "phải bật cờ khi gửi Net.create");
assert.match(main, /\$\("#cc-ok"\)\.disabled = dangTao; \$\("#cc-ok"\)\.textContent = dangTao \? "Đang tạo…" : "Tạo nhân vật";/, "mở màn tạo phải phản ánh request đang chạy");
assert.doesNotMatch(main, /dangTao = false; \$\("#cc-ok"\)\.disabled = false/, "không được mở khóa khi request cũ còn chạy");
assert.match(main, /dangTao = false; \/\/ xong/, "phải nhả cờ sau khi tạo xong");
assert.match(main, /catch \(e\) \{ tra\(\);/, "lỗi phải trả nút về trạng thái cũ trước khi xét hết phiên");
assert.match(main, /document\.body\.classList\.contains\("ui-v5"\)/, "pending tạo phải theo flag V5");

console.log("V5 entry: E01–E07 restyle, pending đăng nhập/tạo nhân vật, giữ Net.login/Net.create và ID form");
