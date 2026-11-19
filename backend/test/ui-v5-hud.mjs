import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => fs.readFileSync(root + p, "utf8");
const hud = read("src/game/hud.js");
const pc = read("src/game/hud-pc.css");
const css = read("src/game/ui-v5.css");

assert.match(pc, /top-frame\.png/, "HUD PC phải dùng top-frame.png của client");
assert.match(pc, /\.jx-bar\.life i \{ background-image: url\("\.\.\/\.\.\/assets\/ui\/hud\/pc\/top-life\.png"\)/, "thiếu thanh sinh lực client");
assert.match(pc, /\.jx-bar\.mana i/, "thiếu thanh nội lực client");
assert.match(pc, /\.jx-bar\.exp i/, "thiếu thanh kinh nghiệm client");

const hudMeta = JSON.parse(read("assets/ui/hud/hud.json"));
const base = hudMeta.chat.tabs.list.map((t) => t.label);
for (const t of ["Tất cả", "Mật", "Phòng", "Bang hội", "Môn phái", "Khác"]) {
  assert.ok(base.includes(t), "hud.json thiếu tab chat " + t);
}
assert.match(hud, /T\.list\.splice\(2, 0, \{ label: "Đội ngũ"/, "hud.js phải chèn tab Đội ngũ thứ 3");
assert.equal(base.length + 1, 7, "tổng tab chat phải là 7");
assert.match(hud, /jx-tab/, "thiếu tab chat");

assert.match(hud, /jx-mm-name/, "thiếu tên bản đồ trên dải minimap");
assert.match(hud, /jx-mm-pos/, "thiếu toạ độ trên dải minimap");
assert.match(hud, /jx-auto/, "thiếu nút Tự đánh");
assert.match(hud, /setAuto\(on\)/, "thiếu setAuto");
assert.match(hud, /jx-slot/, "thiếu ô dùng nhanh");
assert.match(hud, /jx-cd/, "thiếu lớp hồi chiêu ô dùng nhanh");

assert.match(css, /body\.ui-v5 #jxhud \.jx-top::before/, "thiếu V5 top frame");
assert.match(css, /body\.ui-v5 #jxhud \.jx-mm \{/, "thiếu V5 khung minimap");
assert.match(css, /body\.ui-v5 #jxhud \.jx-mm-name/, "thiếu V5 tên bản đồ");
assert.match(css, /body\.ui-v5 #jxhud \.jx-auto \{/, "thiếu V5 nút Tự đánh");
assert.match(css, /body\.ui-v5 #jxhud \.jx-auto\.off/, "thiếu trạng thái Tắt của Tự đánh");
assert.match(css, /body\.ui-v5 #jxhud \.jx-slot \.jx-cd/, "thiếu V5 lớp hồi chiêu");
assert.match(css, /body\.ui-v5 #jxhud \.jx-slot:hover/, "thiếu hover ô dùng nhanh");
assert.match(css, /body\.ui-v5 #jxhud \.jx-tab\.on/, "thiếu V5 tab chat đang chọn");

console.log("V5 HUD: top frame client, 7 tab chat, dải minimap, Tự đánh bật/tắt, ô dùng nhanh + hồi chiêu");
