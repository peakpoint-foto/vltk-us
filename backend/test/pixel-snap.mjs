import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { canPixel, datPixel, snapPixel } from "../../src/game/pixel-snap.js";

assert.equal(canPixel(1, 1), false, "DPR1/raw1: không pixel");
assert.equal(canPixel(2, 2), false, "DPR2/raw2: không pixel");
assert.equal(canPixel(1, 2), true, "DPR1/raw2: pixel");
assert.equal(canPixel(2, 3), true, "DPR3 kẹp 2: pixel");
assert.equal(canPixel(2, 2.0005), false, "chênh dưới ngưỡng: không pixel");
assert.equal(canPixel(2.5, 3), true, "DPR3 kẹp 2.5: pixel");

datPixel(false);
assert.equal(snapPixel(10.4), 10.4, "không pixel: giữ nguyên toạ độ");
assert.equal(snapPixel(10.5), 10.5, "không pixel: không làm tròn");
datPixel(canPixel(1, 1));
assert.equal(snapPixel(10.4), 10.4, "DPR1: giữ nguyên");
datPixel(canPixel(2, 2));
assert.equal(snapPixel(10.4), 10.4, "DPR2: giữ nguyên");
datPixel(canPixel(2, 3));
assert.equal(snapPixel(10.4), 10, "DPR3 kẹp: snap xuống");
assert.equal(snapPixel(10.5), 11, "DPR3 kẹp: snap lên");
assert.equal(snapPixel(-1.5), -1, "snap âm theo Math.round");
assert.equal(snapPixel(0), 0, "snap 0");
assert.equal(snapPixel(100.4), 100, "snap kích thước lớn");
datPixel(false);

const root = fileURLToPath(new URL("../../", import.meta.url));
const map = readFileSync(root + "src/game/map.js", "utf8");
const main = readFileSync(root + "src/game/main.js", "utf8");
const css = readFileSync(root + "src/game/game.css", "utf8");
assert.match(css, /#cv\.pixel\s*\{[^}]*image-rendering:\s*pixelated/, "CSS pixelated");
assert.match(main, /canPixel\(dpr, window\.devicePixelRatio/, "main dùng canPixel");
assert.match(main, /classList\.toggle\("pixel"/, "main toggle #cv.pixel");
assert.match(map, /snapPixel\(o\.x\)/, "drawObj snap x");
assert.match(map, /snapPixel\(o\.y\)/, "drawObj snap y");
assert.match(map, /snapPixel\(cam\.x\)/, "drawBg snap camera x");
assert.match(map, /snapPixel\(cam\.y\)/, "drawBg snap camera y");

const occurrences = [...map.matchAll(/snapPixel\((o|cam)\.(x|y)\)/g)];
assert.equal(occurrences.length, 4, "snapPixel chỉ được dùng cho 4 toạ độ vẽ");
assert.equal((map.match(/snapPixel\(/g) || []).length, 4, "không có snapPixel ngoài draw");

console.log("pixel-snap: ok");
