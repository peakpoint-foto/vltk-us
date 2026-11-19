import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => readFileSync(root + p, "utf8");
const hudPc = read("src/game/hud-pc.css");
const hud = read("src/game/hud.js");
const css = read("src/game/ui-v5.css");
const metrics = JSON.parse(read("docs/qa/ui-v5/tham-my/metrics.json"));

assert.match(hudPc, /body:not\(\.dt\) #jxhud \.jx-bar span \{ top: 10px; bottom: auto; \}/, "HP/MP label phải canh top 10px");
assert.match(css, /body\.ui-v5 #jxhud \.jx-bar span \{[\s\S]*width: max-content; min-width: 46px;[\s\S]*font: 600 12px\/15px var\(--font\)/, "readout HP/MP phải đủ rộng, 12px");
assert.match(css, /body\.ui-v5 #jxhud \.jx-tab \{[\s\S]*color: var\(--v5-tab-ink\)/, "tab phải dùng token tab-ink");
assert.match(css, /body\.ui-v5 #jxhud \.jx-tab\.on \{ color: var\(--v5-tab-on-ink\)/, "tab active phải dùng token tab-on-ink");
assert.match(css, /@media \(prefers-reduced-motion: reduce\)/, "thiếu reduced motion");
assert.match(css, /body\.ui-v5 \.jw-npcanh, body\.ui-v5 \.bc\.chay \{ animation: none !important; \}/, "reduced motion phải tắt animation");
assert.match(hud, /const MM = this\.M\.minimap, mmW = MM \? this\.M\.frame\.w - Math\.min\(MM\.x, MM\.pos\.x\) : 0;/, "thiếu reserve minimap");
assert.match(hud, /const canh = mmW \? innerWidth \/ \(this\.M\.frame\.w \+ 2 \* mmW\) : Infinity;/, "thiếu canh minimap");
assert.match(hud, /return Math\.min\(bac, innerWidth \/ this\.M\.frame\.w, canh\);/, "HUD scale phải clamp theo minimap");

const ids = metrics.results.map((r) => r.id);
for (const id of ["pc1366", "pc1920", "pc2560", "pc1366d3", "mb390", "tab768"]) {
  assert.ok(ids.includes(id), `metrics thiếu ${id}`);
}
for (const r of metrics.results) {
  assert.equal(r.clip.length, 0, `${r.id}: còn cắt chữ`);
  assert.ok(r.minFont >= 12, `${r.id}: chữ < 12px`);
  for (const c of r.contrastPanel || []) assert.ok(c.ratio >= 4.5, `${r.id}: contrast ${c.sel} < 4.5`);
  assert.ok(Number.isFinite(r.goldTop?.goldPct), `${r.id}: thiếu goldTop`);
  assert.ok(Number.isFinite(r.goldFull?.goldPct), `${r.id}: thiếu goldFull`);
}
const lum = (hex) => {
  const c = hex.match(/../g).map((x) => parseInt(x, 16) / 255);
  const f = c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
};
const fg = lum("ffe6a8");
const bg = [0x78, 0x58, 0x1e].map((x, i) => x * 0.55 + [0x10, 0x17, 0x12][i] * 0.45);
const bl = [0x10, 0x17, 0x12].map((_, i) => {
  const x = bg[i] / 255;
  return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
});
const bgLum = 0.2126 * bl[0] + 0.7152 * bl[1] + 0.0722 * bl[2];
assert.ok((Math.max(fg, bgLum) + 0.05) / (Math.min(fg, bgLum) + 0.05) >= 4.5, "tab active contrast < 4.5");

console.log("hud-readout: ok");
