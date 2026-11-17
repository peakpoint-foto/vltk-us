import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => fs.readFileSync(root + p, "utf8");
const css = read("src/game/ui-v5.css");
const dt = read("src/game/dienthoai.js");

assert.match(css, /body\.dt\.ui-v5 #dt \.dt-tren/, "thiếu skin header mobile");
assert.match(css, /body\.dt\.ui-v5 #dt \.dt-tab/, "thiếu skin tab mobile");
assert.match(css, /body\.dt\.ui-v5 #dt \.dt-tudanh[\s\S]*height: 44px/, "Tự đánh mobile phải 44px");
assert.match(css, /body\.dt\.ui-v5 #dt \.dt-baoloi \{ top: 222px/, "phải dời Báo lỗi xuống dưới Tự đánh 44px");
assert.match(css, /body\.dt\.ui-v5 #dt \.dt-noi,[\s\S]*body\.dt\.ui-v5 #dt \.dt-nhat/, "thiếu skin Nói chuyện/Nhặt đồ");
assert.match(css, /body\.dt\.ui-v5 #dt \.dt-chatp/, "thiếu skin panel chat");
assert.match(css, /body\.dt\.ui-v5 #dt \.dt-bdl/, "thiếu skin bản đồ lớn");
assert.match(css, /body\.dt\.ui-v5 #dt \.dt-bang/, "thiếu skin Giang hồ/task");
assert.match(css, /body\.dt-ngang\.ui-v5 #dt \.dt-tab/, "thiếu skin landscape");

assert.match(dt, /const TREN = 68/, "TREN phải giữ 68 (JS/CSS đồng bộ)");
assert.match(dt, /const TREN = 68, TAB = 58/, "TREN/TAB phải giữ 68/58");
assert.match(dt, /CO_MD = 0\.8/, "CO_MD phải giữ 0.8");
assert.match(dt, /\.dt-noi|dt-noi/, "dienthoai.js phải còn nút Nói chuyện");
assert.match(dt, /dt-tudanh/, "dienthoai.js phải còn Tự đánh");
assert.match(dt, /dt-tab/, "dienthoai.js phải còn tab mobile");
assert.match(dt, /_nvV5\(nhom\)/, "thiếu thẻ nhiệm vụ gọn mobile");
assert.match(dt, /dt-v5nv/, "thiếu markup thẻ nhiệm vụ mobile");
assert.match(dt, /H\.setNhiemVu = \(nhom\)/, "phải nối setNhiemVu của hud");
assert.match(css, /body\.dt\.ui-v5 #dt \.dt-v5nv/, "thiếu style thẻ nhiệm vụ mobile");

console.log("V5 mobile: header/tab/action/chat/map/settings-giangho/landscape + target 44px đạt");
