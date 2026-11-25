// M2: khi rời trang chỉ được có MỘT đường dọn hiện diện — beacon "api/thoat" (net.js) gọi DO /roi.
// Trước đây main.js cũng gửi Net.leave keepalive; nhịp đó có thể tới sau beacon và đăng ký lại
// hiện diện, để lại người chơi "ma" tới khi donRac dọn (120 s).
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const main = readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8");
const net = readFileSync(new URL("../../src/game/net.js", import.meta.url), "utf8");
let pass = 0;
const ok = m => { pass++; console.log("PASS", m); };

const pagehide = main.match(/addEventListener\("pagehide",[\s\S]*?\}\);/);
assert.ok(pagehide, "main.js phải có handler pagehide");
assert.ok(/Net\.flush\(true\)/.test(pagehide[0]), "pagehide phải flush(true)");
assert.ok(!/Net\.leave\(/.test(pagehide[0]), "pagehide không được gửi thêm nhịp leave (đua với beacon)");
ok("main.js: pagehide chỉ save/flush, không gửi nhip leave");

assert.ok(/sendBeacon\("api\/thoat"\)/.test(net), "net.js phải còn beacon api/thoat");
ok("net.js: beacon api/thoat vẫn là đường dọn hiện diện duy nhất");

console.log(`pagehide-thoat: ${pass} PASS`);
