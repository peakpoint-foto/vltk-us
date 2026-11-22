import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => fs.readFileSync(root + p, "utf8");
const exists = (p) => fs.existsSync(root + p);

const css = read("src/game/ui-v5.css");
const fonts = read("src/game/fonts.css");
const game = read("game.html");
const index = read("index.html");
const main = read("src/game/main.js");
const uiwin = read("src/game/uiwin.js");
const hud = read("src/game/hud.js");

for (const t of ["--v5-bg", "--v5-text", "--v5-gold", "--v5-line", "--v5-font"]) assert.ok(css.includes(t), "thiếu token " + t);
for (const c of [".v5-btn", ".v5-slot", ".v5-input", ".v5-tab", ".v5-toggle", ".v5-progress", ".v5-chip", ".v5-card"]) assert.ok(css.includes(c), "thiếu component " + c);
assert.match(css, /body\.ui-v5 #jxhud \.jx-nvbang/, "thiếu scope HUD task panel");
assert.match(css, /Andada Pro/, "thiếu font Andada Pro trong ui-v5.css");
// Palette ngữ nghĩa: chỉ được khai báo trong body.ui-v5, ngoài ra phải dùng var(--v5-*)
const head = css.slice(css.indexOf("body.ui-v5 {"), css.indexOf("}", css.indexOf("body.ui-v5 {")));
const rest = css.replace(head, "").replace(/\/\*[\s\S]*?\*\//g, ""); // bỏ chú thích trước khi quét
for (const raw of ["#e88c7d", "#7bc47b", "#8fb8ff", "#4de84d", "#ff8a66", "#2a2a22", "#0c1410"]) {
  assert.ok(!rest.includes(raw), "màu ngữ nghĩa phải dùng token, còn hard-code " + raw);
}
// Giá trị đã token hoá: cấm quay lại dạng thô (màu ngữ nghĩa + vật liệu panel/vàng/mực)
for (const raw of ["#8e3a32", "#7bff57", "#c9a85a", "#e8c788", "#2a3a30", "#120d06", "#e8fbf3", "#101712e", "rgba(10, 16, 12", "rgba(20, 32, 26", "rgba(8, 14, 10"]) {
  assert.ok(!rest.includes(raw), "phải dùng token thay cho giá trị thô " + raw);
}
// Ngoại lệ có chủ đích: #000 và rgba(0,0,0,…) là viền/bóng đổ, không mang nghĩa trạng thái
const noBlack = rest.replace(/#000\b/gi, "").replace(/rgba\(0,\s*0,\s*0[^)]*\)/g, "");
assert.doesNotMatch(noBlack, /#[0-9a-f]{3,8}\b/i, "còn hex ngoài token (không phân biệt hoa thường)");
assert.doesNotMatch(noBlack, /rgba?\(\s*\d/, "còn rgb/rgba số ngoài token (ngoài viền/bóng đen)");
assert.match(rest, /--v5-panel-rgb/, "panel phải dùng --v5-panel-rgb");
for (const t of ["--v5-ink-strong", "--v5-tab-ink", "--v5-gold-soft", "--v5-panel-2-rgb", "--v5-scrim-rgb"]) {
  assert.ok(head.includes(t), "thiếu token " + t);
}
const defs = [...head.matchAll(/--v5-([a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]);
const ten = new Map(defs);
assert.ok(ten.size >= 7, "thiếu token ngữ nghĩa");
for (const [k, v] of defs) assert.notEqual(v, `var(--v5-${k})`, "token tự tham chiếu: --v5-" + k);
for (const [, name] of css.matchAll(/var\(--v5-([a-z-]+)\)/g)) assert.ok(ten.has(name), "dùng token chưa định nghĩa: --v5-" + name);

assert.match(fonts, /font-family: 'Andada Pro'/, "fonts.css thiếu @font-face Andada Pro");
for (const f of ["andada-pro-vietnamese.woff2", "andada-pro-latin-ext.woff2", "andada-pro-latin.woff2"]) assert.ok(exists("assets/ui/fonts/" + f), "thiếu font " + f);

for (const [name, html] of [["game.html", game], ["index.html", index]]) {
  assert.match(html, /src\/game\/ui-v5\.css/, name + " chưa nạp ui-v5.css");
  assert.ok(html.indexOf("ui-v5.css") > html.indexOf("entry.css"), name + " phải nạp ui-v5.css sau entry.css");
}
assert.match(main, /vl_uiV5/, "main.js thiếu flag localStorage");
assert.match(main, /ui=v5/, "main.js thiếu query ?ui=v5");
assert.match(hud, /_nvV5/, "hud.js thiếu renderer V5");
assert.match(hud, /ui-v5/, "hud.js chưa nhánh flag V5");

assert.ok(css.includes("--v5-panel-solid"), "thiếu token --v5-panel-solid");
assert.match(uiwin, /s\.trans === 0/, "chỉ cửa sổ trans=0 mới được phủ nền đục");
assert.match(css, /\[data-n="ClickHere"\] \.jw-t/, "phải ẩn chữ placeholder ClickHere");
assert.match(css, /text-overflow: ellipsis/, "title status/items phải ellipsis");
assert.ok((css.match(/var\(--v5-font\)/g) || []).length >= 5, "token --v5-font phải còn được dùng");

console.log("V5 tokens: palette, C01–C06, task C11, Andada Pro self-host và flag ?ui=v5 đạt");
