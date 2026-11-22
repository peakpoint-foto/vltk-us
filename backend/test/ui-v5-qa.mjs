import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => fs.readFileSync(root + p, "utf8");
const exists = (p) => fs.existsSync(root + p);

const css = read("src/game/ui-v5.css");
const main = read("src/game/main.js");
const game = read("game.html");
const index = read("index.html");
const registry = read("tools/bo-core.mjs");

const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").split("}");
for (const rule of rules) {
  const body = rule.trim();
  if (!body || body.startsWith("@")) continue;
  const i = body.indexOf("{");
  if (i < 0) continue;
  const sel = body.slice(0, i).trim();
  if (/^(from|to|\d+%)$/.test(sel) || sel.startsWith("from") || sel.startsWith("to ")) continue;
  const scoped = (x) => /^body\.(dt\.)?(dt-ngang\.)?ui-v5/.test(x);
  // tách selector ở cấp ngoài, bỏ qua dấu phẩy bên trong :is(...)
  const splitSel = (t) => { const out = []; let d = 0, cur = ""; for (const ch of t) { if (ch === "(") d++; else if (ch === ")") d--; if (ch === "," && d === 0) { out.push(cur.trim()); cur = ""; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
  for (const s of splitSel(sel)) assert.ok(scoped(s), "selector V5 chưa scope body.ui-v5: " + s);
}

assert.match(css, /--v5-font: "Andada Pro"/, "thiếu font token");
assert.match(css, /\.v5-btn \{[\s\S]*?min-height: 48px/, "C01 phải 48px");
assert.match(css, /\.v5-slot \{[\s\S]*?width: 48px; height: 48px/, "C02 phải 48px");
assert.match(css, /\.v5-input \{[\s\S]*?min-height: 48px/, "C03 phải 48px");
assert.match(css, /\.v5-tab \{[\s\S]*?min-height: 48px/, "C04 phải 48px");
assert.match(css, /:is\(#s-login, #s-select, #s-server, #s-create\) \.entry-btn \{[\s\S]*?min-height: 48px/, "entry button phải 48px");
assert.match(css, /body\.dt\.ui-v5 #dt \.dt-tudanh[\s\S]*?height: 44px/, "mobile action phải 44px");

assert.match(main, /if \(mode === "v4"\)[^\n]*classList\.remove\("ui-v5"\)/, "?ui=v4 phải tắt V5");
assert.match(main, /getItem\("vl_uiV5"\) === "0"[^\n]*classList\.remove\("ui-v5"\)/, "vl_uiV5=0 tắt V5");
assert.match(main, /classList\.add\("ui-v5"\);\n  \} catch/, "flag phải bật mặc định");
assert.match(main, /mode === "v4"[\s\S]*?classList\.remove\("ui-v5"\)/, "phải có đường tắt ?ui=v4");

for (const [name, html] of [["game.html", game], ["index.html", index]]) {
  const i5 = html.indexOf("ui-v5.css");
  assert.ok(i5 > 0, name + " thiếu ui-v5.css");
  assert.ok(i5 > html.indexOf("game.css") && i5 > html.indexOf("entry.css"), name + " phải nạp ui-v5.css sau CSS gốc");
}

for (const t of ["ui-v5-tokens", "ui-v5-hud", "ui-v5-windows", "ui-v5-auto-tabs", "ui-v5-states", "ui-v5-mobile", "ui-v5-entry", "ui-v5-events", "ui-v5-overlay", "ui-v5-qa"]) {
  assert.ok(registry.includes(`"${t}"`), "chưa đăng ký test " + t);
  assert.ok(exists(`backend/test/${t}.mjs`), "thiếu file test " + t);
}
assert.ok(exists("src/game/ui-v5.css"), "thiếu lớp ui-v5.css");
assert.ok(exists("assets/ui/fonts/OFL-Andada-Pro.txt"), "thiếu license font");

console.log("V5 QA: mọi selector scope body.ui-v5, hit 44/48px, flag mặc định bật (v4 opt-out), load order và 10 test đã đăng ký");
