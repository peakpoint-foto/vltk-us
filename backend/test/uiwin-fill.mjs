import assert from "node:assert/strict";
import { UiWindow } from "../../src/game/uiwin.js";

let v5 = false;
global.document = {
  body: { classList: { contains: (c) => c === "ui-v5" && v5 } },
  createElement: () => ({ style: {}, className: "" }),
};
const fake = { _img() {}, mgr: { base: "" } };
const box = (s) => UiWindow.prototype._box.call(fake, s, "jw");

v5 = true;
const a = box({ x: 1, y: 2, w: 100, h: 200, trans: 0 });
assert.equal(a.style.backgroundColor, "var(--v5-panel-solid)", "trans:0 + V5 phải fill");
assert.equal(a.style.width, "100px");
v5 = false;
const b = box({ x: 1, y: 2, w: 100, h: 200, trans: 0 });
assert.equal(b.style.backgroundColor, undefined, "V4 không được fill");
v5 = true;
const c = box({ x: 1, y: 2, w: 100, h: 200, trans: 1 });
assert.equal(c.style.backgroundColor, undefined, "trans khác 0 không fill");
const d = box({ x: 0, y: 0, w: 120, h: 220, trans: 0 });
assert.equal(d.style.backgroundColor, "var(--v5-panel-solid)", "reopen trans:0 fill lại");
assert.equal(d.style.width, "120px", "resize cập nhật kích thước");
assert.equal(d.style.height, "220px");
v5 = false;
assert.equal(d.style.backgroundColor, "var(--v5-panel-solid)", "toggle runtime không sửa cửa sổ đã tạo");
v5 = true;
const e = box({ x: 0, y: 0, w: 50, h: 60, trans: 0 });
assert.equal(e.style.backgroundColor, "var(--v5-panel-solid)", "tạo mới sau toggle V5 fill");

console.log("uiwin-fill: ok");
