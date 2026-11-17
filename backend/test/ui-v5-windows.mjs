import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => fs.readFileSync(root + p, "utf8");
const uiwin = read("src/game/uiwin.js");
const css = read("src/game/ui-v5.css");
const windows = read("src/game/windows.js");
const meta = JSON.parse(read("assets/ui/win/win.json")).windows;

const GROUPS = {
  1: ["status", "items", "skills", "task", "system", "options"],
  2: ["itemex", "other", "team", "friend", "portrait", "loginprize"],
  3: ["market", "cart", "faction", "chatroom", "exchange"],
  4: ["shop", "trade", "store", "money", "xephang", "datmk", "doimk", "banphim", "soluong"],
  5: ["tumau", "giao", "thuong", "nhapchu", "giupdo", "tin", "sap", "dinhgia", "loirao", "chotroi", "tienDo"],
  dialogs: ["info2", "msgsel", "describe", "hoi", "giupdohinh"],
};

assert.match(uiwin, /dataset\.w5 = key/, "uiwin.js thiếu data-w5");
assert.match(uiwin, /this\.el\.dataset\.win = key/, "uiwin.js mất data-win");

const block = uiwin.slice(uiwin.indexOf("const PC_WINDOWS_V5"), uiwin.indexOf("const PC_WINDOWS_V4"));
for (const [g, keys] of Object.entries(GROUPS)) {
  for (const key of keys) {
    assert.ok(new RegExp("\\n  " + key + ": \\{").test(block), "PC_WINDOWS thiếu nhóm " + g + ": " + key);
  }
}
const real = Object.keys(meta).filter((k) => k !== "bienhieu");
for (const key of real) assert.ok(new RegExp("\\n  " + key + ": \\{").test(block), "PC_WINDOWS thiếu cửa sổ " + key);
assert.equal(real.length, 42, "win.json phải có 42 cửa sổ dựng được (bienhieu không có Main)");

for (const [key, w, h] of [[ "status", 318, 438], ["items", 214, 474], ["skills", 205, 376], ["task", 433, 440], ["system", 213, 180], ["options", 205, 252],
  ["other", 315, 438], ["portrait", 428, 376], ["market", 560, 476], ["exchange", 428, 376], ["shop", 211, 430], ["store", 214, 454],
  ["xephang", 433, 300], ["banphim", 217, 248], ["tumau", 214, 395], ["gia o", 214, 367], ["thuong", 433, 286], ["tin", 433, 300], ["chotroi", 579, 524]]) {
  const k = key === "gia o" ? "giao" : key;
  const re = new RegExp("\\n  " + k + ": \\{[^}]*w: " + w + ", h: " + h);
  assert.match(block, re, "PC_WINDOWS sai cỡ " + k);
}

assert.match(uiwin, /if \(!pc \|\| pc\.noPos\) return;/, "layoutPc phải bỏ qua cửa sổ noPos (vị trí do code đặt)");
assert.match(uiwin, /export const pcCua = \(key\) =>[\s\S]*?PC_WINDOWS_V5\[key\] : PC_WINDOWS_V4\[key\]/, "pcCua phải chọn bảng theo flag V5");
assert.match(uiwin, /const PC_WINDOWS_V4 = \{[\s\S]*?status: \{ x: 33, y: 231, w: 300, h: 447/, "bảng V4 phải giữ nguyên bộ cũ");
assert.match(uiwin, /const pc = pcCua\(this\.key\);/, "layoutPc phải dùng pcCua");
for (const k of ["hoi", "info2", "msgsel", "describe", "trade", "money", "soluong", "nhapchu", "dinhgia", "loirao", "tienDo"]) {
  assert.match(block, new RegExp("\\n  " + k + ": \\{[^}]*noPos: true"), "thiếu cờ noPos cho " + k);
}

assert.match(uiwin, /trangThai\(kind, title, body, vung, opts = \{\}\)/, "UiWindow thiếu trangThai()");
assert.match(uiwin, /document\.body\.classList\.contains\("ui-v5"\)\) return this;/, "trangThai phải theo flag V5");
assert.match(uiwin, /this\._tt5\.remove\(\)/, "trangThai(null) phải gỡ lớp");

for (const kind of ["empty", "pending", "locked", "rejected", "expired", "done", "loading", "error"]) {
  assert.ok(css.includes('data-kind="' + kind + '"'), "ui-v5.css thiếu trạng thái S01 " + kind);
}
assert.match(css, /body\.ui-v5 #jxwin \.v5-s01 \{/, "thiếu lớp .v5-s01");
assert.match(css, /body\.ui-v5 #jxwin \.jw:not\(\[data-w5="info2"\]\)/, "thiếu font V5 cho cửa sổ thường");
assert.match(css, /\.jw-box:hover \{ box-shadow: inset 0 0 0 1px var\(--v5-gold\); \}/, "thiếu hover ô đồ V5");

assert.match(windows, /w\.trangThai\("empty", "Túi trống"/, "hành trang chưa có trạng thái rỗng S01");
assert.match(windows, /w\.trangThai\("locked", "Đối phương đã khóa"/, "giao dịch chưa có trạng thái khóa S01");
assert.match(windows, /w\.trangThai\("done", "Đã xác nhận", "", oBox, \{ strip: true \}\)/, "giao dịch chưa có trạng thái xong S01");
assert.match(windows, /w\.trangThai\("pending", "Chờ đối phương"/, "giao dịch chưa có trạng thái chờ S01");
assert.match(windows, /w\.trangThai\(null\);/, "phải gỡ trạng thái khi danh sách có dữ liệu");

console.log("V5 windows: 42/42 cửa sổ có PC_WINDOWS + data-w5, nhóm 1–5, noPos, S01 empty/pending/locked/done");
