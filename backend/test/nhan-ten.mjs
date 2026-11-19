import assert from "node:assert/strict";
import { clampNhan } from "../../src/game/nhan-ten.js";
import { World } from "../../src/game/world.js";

assert.equal(clampNhan(500, 100, { l: 0, r: 300 }), 248, "chạm mép phải: lùi vào nửa chữ + 2");
assert.equal(clampNhan(10, 100, { l: 0, r: 300 }), 52, "chạm mép trái: đẩy vào nửa chữ + 2");
assert.equal(clampNhan(150, 100, { l: 0, r: 300 }), 150, "ở giữa: giữ nguyên");
assert.equal(clampNhan(150, 400, { l: 0, r: 300 }), 150, "chữ rộng hơn khung: canh giữa");
assert.equal(clampNhan(50, 100, null), 50, "không có khung nhìn: giữ nguyên");
assert.equal(clampNhan(248, 100, { l: 0, r: 300 }), 248, "đúng mép: không đổi");
assert.equal(clampNhan(248.4, 100, { l: 0, r: 300 }), 248, "sát mép: kẹp về đúng mép");
assert.equal(clampNhan(10, 100, { l: 0, r: 104 }), 52, "khung đúng bằng chữ + 4: canh giữa");
assert.equal(clampNhan(10, 100, { l: 0, r: 200 }), 52, "khung rộng hơn: kẹp mép trái");
assert.equal(clampNhan(500, 100, { l: 0, r: 200 }), 148, "khung rộng hơn: kẹp mép phải");
assert.equal(clampNhan(500, 100, { l: 0, r: 150 }), 98, "zoom/thu hẹp khung: kẹp theo view mới");
assert.equal(clampNhan(0, 100, { l: 100, r: 400 }), 152, "pan trái: kẹp theo view đã dời");
assert.equal(clampNhan(600, 100, { l: 100, r: 400 }), 348, "pan phải: kẹp theo view đã dời");
assert.equal(clampNhan(9, 14, { l: 0, r: 200 }), 9, "tên ngắn: kẹp mép trái");
assert.equal(clampNhan(500, 14, { l: 0, r: 200 }), 191, "tên ngắn: kẹp mép phải");
assert.equal(clampNhan(500, 300, { l: 0, r: 200 }), 100, "tên dài hơn khung: canh giữa");

const calls = [];
const ctx = {
  textAlign: "center",
  textBaseline: "middle",
  font: "font-cu",
  fillStyle: "",
  measureText(s) { return { width: String(s).length * 7 }; },
  fillText(s, x, y) { calls.push({ s, x, y }); },
};
const fake = { _view: { l: 0, r: 300 } };
const w = World.prototype.label.call(fake, ctx, 500, 50, "abc", "#fff");
assert.equal(w, 21, "label trả bề ngang chữ");
assert.equal(calls.at(-1).x, 288, "label kẹp mép phải");
assert.equal(calls.at(-1).y, 50, "label giữ y");
assert.equal(ctx.font, "font-cu", "label phải khôi phục font");

calls.length = 0;
const w2 = World.prototype.label2.call(fake, ctx, 500, 50, ["a", "#fff"], ["bbb", "#000"]);
assert.equal(w2, 28, "label2 trả tổng bề ngang");
assert.ok(calls.some((c) => c.s === "a" && c.x === 270), "label2 kẹp tâm rồi trừ nửa tổng");
assert.ok(calls.some((c) => c.s === "bbb" && c.x === 277), "label2 vẽ phần thứ hai");
assert.equal(ctx.font, "font-cu", "label2 phải khôi phục font");

const giua = { _view: { l: 0, r: 300 } };
calls.length = 0;
World.prototype.label.call(giua, ctx, 150, 50, "abc", "#fff");
assert.equal(calls.at(-1).x, 150, "object giữa khung không đổi vị trí");

console.log("nhan-ten: ok");
