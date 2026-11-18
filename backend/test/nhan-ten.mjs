import assert from "node:assert/strict";
import { clampNhan } from "../../src/game/nhan-ten.js";

assert.equal(clampNhan(500, 100, { l: 0, r: 300 }), 248, "chạm mép phải: lùi vào nửa chữ + 2");
assert.equal(clampNhan(10, 100, { l: 0, r: 300 }), 52, "chạm mép trái: đẩy vào nửa chữ + 2");
assert.equal(clampNhan(150, 100, { l: 0, r: 300 }), 150, "ở giữa: giữ nguyên");
assert.equal(clampNhan(150, 400, { l: 0, r: 300 }), 150, "chữ rộng hơn khung: canh giữa");
assert.equal(clampNhan(50, 100, null), 50, "không có khung nhìn: giữ nguyên");
assert.equal(clampNhan(248, 100, { l: 0, r: 300 }), 248, "đúng mép: không đổi");
assert.equal(clampNhan(248.4, 100, { l: 0, r: 300 }), 248, "sát mép: kẹp về đúng mép");
console.log("nhan-ten: ok");
