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
const hud = read("src/game/hud.js");

for (const t of ["--v5-bg", "--v5-text", "--v5-gold", "--v5-line", "--v5-font"]) assert.ok(css.includes(t), "thiếu token " + t);
for (const c of [".v5-btn", ".v5-slot", ".v5-input", ".v5-tab", ".v5-toggle", ".v5-progress", ".v5-chip", ".v5-card"]) assert.ok(css.includes(c), "thiếu component " + c);
assert.match(css, /body\.ui-v5 #jxhud \.jx-nvbang/, "thiếu scope HUD task panel");
assert.match(css, /Andada Pro/, "thiếu font Andada Pro trong ui-v5.css");
for (const raw of ["#e88c7d", "#7bc47b", "#8fb8ff", "#4de84d", "#ff8a66", "#2a2a22", "#0c1410"]) {
  assert.ok(!css.includes(raw), "màu ngữ nghĩa phải dùng token, còn hard-code " + raw);
}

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

console.log("V5 tokens: palette, C01–C06, task C11, Andada Pro self-host và flag ?ui=v5 đạt");
