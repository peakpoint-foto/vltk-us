// M1: rời game khi đang tải bãi không được dựng lại world / mở lại WS.
// Test phần logic thuần (số phiên) + kiểm dây nối trong main.js.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {taoPhienGame} from "../../src/game/phien-game.js";

const src = readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8");
let pass = 0;
const ok = m => { pass++; console.log("PASS", m); };

// 1) Số phiên: mốc cũ mất hiệu lực ngay khi sang phiên mới.
const p = taoPhienGame();
const moc = p.so();
assert.equal(p.con(moc), true);
p.moi();
assert.equal(p.con(moc), false, "mốc cũ phải mất hiệu lực sau moi()");
assert.equal(p.con(p.so()), true);
p.moi();
assert.equal(p.con(moc), false);
assert.equal(p.con(moc + 1), false, "chỉ mốc mới nhất còn hiệu lực");
ok("phien-game: moi() vô hiệu hoá mọi mốc cũ");

// 2) Dây nối trong main.js: stopGame tăng số, loadZone cầm số và kiểm sau các await.
assert.match(src, /const phienGame = taoPhienGame\(\);/, "main.js phải tạo phienGame");
assert.match(src, /function stopGame\(\) \{\s*phienGame\.moi\(\);/, "stopGame phải tăng số phiên");
assert.match(src, /async function loadZone\(zone, opt, L\) \{\s*const phien = phienGame\.so\(\);/, "loadZone phải cầm số phiên");
assert.match(src, /if \(!conPhien\(\)\) return;\s*world = w;/, "phải kiểm phiên trước khi gán world");
assert.ok((src.match(/if \(!conPhien\(\)\) return;/g) || []).length >= 3, "phải kiểm sau các await chính (map, private farm, hoạt ảnh)");
ok("main.js: loadZone dừng khi phiên đã đổi, trước khi gán world");

console.log(`phien-game: ${pass} PASS`);
