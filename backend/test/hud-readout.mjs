import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => readFileSync(root + p, "utf8");
const hudPc = read("src/game/hud-pc.css");
const hud = read("src/game/hud.js");
const css = read("src/game/ui-v5.css");

assert.match(hudPc, /body:not\(\.dt\) #jxhud \.jx-bar span \{ top: 10px; bottom: auto; \}/, "HP/MP label phải canh top 10px");
assert.match(css, /body\.ui-v5 #jxhud \.jx-bar span \{[\s\S]*width: max-content; min-width: 46px;[\s\S]*font: 600 12px\/15px var\(--font\)/, "readout HP/MP phải đủ rộng, 12px");
assert.match(css, /body\.ui-v5 #jxhud \.jx-tab \{[\s\S]*color: var\(--v5-tab-ink\)/, "tab phải dùng token tab-ink");
assert.match(css, /body\.ui-v5 #jxhud \.jx-tab\.on \{ color: var\(--v5-tab-on-ink\)/, "tab active phải dùng token tab-on-ink");
assert.match(css, /@media \(prefers-reduced-motion: reduce\)/, "thiếu reduced motion");
assert.match(css, /body\.ui-v5 \.jw-npcanh, body\.ui-v5 \.bc\.chay \{ animation: none !important; \}/, "reduced motion phải tắt animation");
assert.match(hud, /const MM = this\.M\.minimap, mmW = MM \? this\.M\.frame\.w - Math\.min\(MM\.x, MM\.pos\.x\) : 0;/, "thiếu reserve minimap");
assert.match(hud, /const canh = mmW \? innerWidth \/ \(this\.M\.frame\.w \+ 2 \* mmW\) : Infinity;/, "thiếu canh minimap");
assert.match(hud, /return Math\.min\(bac, innerWidth \/ this\.M\.frame\.w, canh\);/, "HUD scale phải clamp theo minimap");

console.log("hud-readout: ok");
