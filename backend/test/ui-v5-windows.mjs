import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => fs.readFileSync(root + p, "utf8");
const uiwin = read("src/game/uiwin.js");
const css = read("src/game/ui-v5.css");
const windows = read("src/game/windows.js");

assert.match(uiwin, /dataset\.w5 = key/, "uiwin.js thiếu data-w5");
assert.match(uiwin, /this\.el\.dataset\.win = key/, "uiwin.js mất data-win");
for (const [key, w, h] of [["status", 318, 438], ["items", 214, 474], ["skills", 205, 376], ["task", 433, 440], ["system", 213, 180], ["options", 205, 252]]) {
  const re = new RegExp(key + ':\\s*\\{[^}]*w:\\s*' + w + ',\\s*h:\\s*' + h);
  assert.match(uiwin, re, "PC_WINDOWS thiếu " + key + " " + w + "×" + h);
}

for (const key of ["status", "items", "skills", "task", "system", "options"]) {
  assert.ok(css.includes('data-w5="' + key + '"'), "ui-v5.css thiếu shell " + key);
}
for (const img of ["x_45394681.png", "daojumianban_e0caefad.png", "x_a8bd269d.png", "x_e8a421d2.png", "x_c4ae5b32.png", "x_184d5eab.png"]) {
  assert.ok(css.includes(img), "ui-v5.css thiếu asset client " + img);
}
assert.match(css, /jw\[data-w5="system"\][\s\S]*height:\s*180px\s*!important/, "system phải cao 180px");
assert.match(css, /#jxwin \.nvx/, "thiếu style nvx task window");
assert.match(css, /data-w5="status"\]::before[\s\S]*content: "Nhân vật"/, "thiếu title Nhân vật thay nền sai");
assert.match(css, /#jxwin :is\(/, "thiếu font family cho 6 cửa sổ");

assert.match(windows, /_status\(\)/, "windows.js thiếu _status");
assert.match(windows, /_items\(\)/, "windows.js thiếu _items");
assert.match(windows, /_skills\(\)/, "windows.js thiếu _skills");
assert.match(windows, /_task\(\)/, "windows.js thiếu _task");
assert.match(windows, /_system\(\)/, "windows.js thiếu _system");
assert.match(windows, /_options\(\)/, "windows.js thiếu _options");

console.log("V5 windows: shell data-w5, 6 kích thước core, asset client và nvx đạt");
