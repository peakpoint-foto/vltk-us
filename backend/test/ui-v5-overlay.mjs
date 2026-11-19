import assert from "node:assert/strict";
import { htmlTrangThai, viTriTrangThai, pcCua } from "../../src/game/uiwin.js";

assert.equal(htmlTrangThai("locked", "Đối phương đã khóa", ""), "<b>Đối phương đã khóa</b>");
assert.equal(htmlTrangThai("empty", "Túi trống", "Chưa có món."), "<b>Túi trống</b><span>Chưa có món.</span>");
assert.equal(htmlTrangThai("error", "<script>x</script>", "a & b"), "<b>&lt;script&gt;x&lt;/script&gt;</b><span>a &amp; b</span>");
assert.equal(htmlTrangThai("done", "", ""), "");

const vung = { style: { left: "9px", top: "53px" }, offsetWidth: 224, offsetHeight: 112 };
const strip = viTriTrangThai(vung, { strip: true });
assert.deepEqual([strip.left, strip.top, strip.width, strip.height], ["8px", "32px", "", "18px"], "dải trạng thái phải nằm trên đỉnh cửa sổ");
assert.equal(strip.flexDirection, "row", "dải phải nằm ngang");
// lưới ô của khung giao dịch bắt đầu ở y=53: dải 32..50 không được giao với lưới
const gridTop = 53, stripTop = parseInt(strip.top, 10), stripBottom = stripTop + parseInt(strip.height, 10);
assert.ok(stripBottom <= gridTop, `dải (${stripTop}..${stripBottom}) chồng lưới (${gridTop})`);
const full = viTriTrangThai(vung);
assert.deepEqual([full.left, full.top, full.width, full.height], ["9px", "53px", "224px", "112px"], "trạng thái đầy đủ phủ đúng vùng");
const def = viTriTrangThai(null);
assert.deepEqual([def.left, def.right, def.top, def.bottom], ["6px", "6px", "36px", "44px"], "mặc định phủ thân cửa sổ");

globalThis.document = { body: { classList: { contains: () => false } } };
assert.deepEqual([pcCua("status").w, pcCua("status").h], [300, 447], "V4 phải dùng bảng cũ");
assert.equal(pcCua("portrait"), undefined, "V4 không được áp bảng 42 cửa sổ");
globalThis.document = { body: { classList: { contains: () => true } } };
assert.deepEqual([pcCua("status").w, pcCua("status").h], [318, 438], "V5 dùng bảng mới");
assert.equal(pcCua("portrait").w, 428, "V5 có cửa sổ nhóm 2");
assert.equal(pcCua("chotroi").w, 579, "V5 có cửa sổ nhóm 5");
assert.equal(pcCua("hoi").noPos, true, "hộp thoại giữa màn phải noPos");

console.log("V5 overlay: html escape, vị trí dải/đầy đủ, bảng V4 vs V5 theo flag");
