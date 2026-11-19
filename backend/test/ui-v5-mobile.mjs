import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { GD_HANG, GD_XEP, hangCua, oTrong } from "../../src/game/gd-hang.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => fs.readFileSync(root + p, "utf8");
const css = read("src/game/ui-v5.css");
const dt = read("src/game/dienthoai.js");
const windows = read("src/game/windows.js");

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

// ---------- A5: giao dịch trên điện thoại dùng danh sách hàng (list-view) thay lưới ô ----------
assert.match(css, /body\.dt\.ui-v5 #jxwin \.jw\[data-w5="exchange"\] \.gd-list \{[\s\S]*?overflow-y: auto/, "thiếu list-view giao dịch mobile (cuộn được)");
assert.match(css, /\.gd-list \.jw-it \{[\s\S]*?height: 54px !important/, "hàng giao dịch phải cao 54 (≥44 sau scale)");
assert.match(css, /\.gd-list \.jw-it::after \{\s*content: attr\(data-ten\)/, "hàng giao dịch phải hiện tên món");
assert.match(css, /\.gd-list \.jw-it \.jw-cell \{ display: none; \}/, "hàng giao dịch không vẽ nền ô lưới");
assert.match(css, /\[data-n="AddMoney"\]::after/, "thiếu hình nút + tiền của vùng chạm 54");
assert.match(css, /\[data-n="ReduceMoney"\]::after/, "thiếu hình nút − tiền của vùng chạm 54");
assert.match(css, /background-position-y: center !important/, "nút Đồng ý / Xác nhận / Hủy bỏ phải canh giữa hình trong vùng chạm 54");
assert.match(windows, /_gdList\(\) \{/, "windows.js thiếu _gdList() (guard điện thoại V5)");
assert.match(windows, /classList\.toggle\("gd-list", on\)/, "windows.js chưa gắn class gd-list");
assert.match(windows, /_gdDatNhanh\(H\)/, "windows.js thiếu đặt món bằng ô trống đầu tiên cho list-view");
assert.match(windows, /_gdChamHang\(b, xem, e\)/, "windows.js thiếu chạm hàng của list-view");
assert.match(windows, /if \(box\.classList\.contains\("gd-list"\)\)/, "_cellAt phải có nhánh danh sách hàng");
assert.match(dt, /!el\.closest\("#jxwin \.gd-list"\)/, "dienthoai.js phải để list-view nhận chạm thay vì kéo");

// vùng chạm: page co CO_MD 0,8, cửa sổ co (innerWidth - 8) / 428
const CO = 0.8, K = (W) => (W / CO - 8) / 428 * CO;
for (const W of [360, 375, 390]) assert.ok(GD_HANG * K(W) >= 44, `hàng ${GD_HANG} ở ${W}px = ${(GD_HANG*K(W)).toFixed(1)} phải ≥ 44`);
const NUT = ["AddMoney", "ReduceMoney", "OkBtn", "TradeBtn", "CancelBtn"];
for (const k of NUT) {
  const [, , w, h] = GD_XEP[k];
  assert.ok(Math.min(w, h) * K(390) >= 44, `${k} ${w}×${h} phải ≥ 44 CSS px sau scale`);
}
// bố cục giao dịch mobile chỉ đặt được các mục có trong win.json
const meta = JSON.parse(read("assets/ui/win/win.json")).windows.exchange;
for (const k of Object.keys(GD_XEP)) {
  if (k === "Main") continue;
  assert.ok(meta.order.includes(k), `GD_XEP có mục không tồn tại trong win.json: ${k}`);
}
const [, , MW, MH] = GD_XEP.Main;
assert.ok(MH > 376, "khung giao dịch mobile phải cao hơn 376 để chứa danh sách + hàng nút 50");
for (const k of [...NUT, "OtherItemsBox", "SelfItemsBox", "TakewithItemsBox"]) {
  const [x, y, w, h] = GD_XEP[k];
  assert.ok(x >= 0 && y >= 0 && x + w <= MW && y + h <= MH, `${k} phải nằm trong khung giao dịch`);
}
for (let i = 0; i < NUT.length; i++) for (let j = i + 1; j < NUT.length; j++) {
  const [ax, ay, aw, ah] = GD_XEP[NUT[i]], [bx, by, bw, bh] = GD_XEP[NUT[j]];
  assert.ok(ax + aw <= bx || bx + bw <= ax || ay + ah <= by || by + bh <= ay, `${NUT[i]} chồng ${NUT[j]}`);
}

// hàng -> ô của lưới máy chủ (danh sách không có cột; đặt món = ô trống đầu tiên)
assert.equal(hangCua(0), 0);
assert.equal(hangCua(GD_HANG - 1), 0);
assert.equal(hangCua(GD_HANG), 1);
assert.equal(hangCua(-5), 0);
assert.equal(hangCua(10, 2 * GD_HANG), 2);
assert.deepEqual(oTrong([], [1, 1], 8, 4), { x: 0, y: 0 });
assert.deepEqual(oTrong([{ x: 0, y: 0, c: [1, 1] }], [1, 1], 8, 4), { x: 1, y: 0 });
assert.deepEqual(oTrong([{ x: 0, y: 0, c: [2, 2] }], [1, 1], 8, 4), { x: 2, y: 0 });
assert.deepEqual(oTrong([{ x: 0, y: 0, c: [2, 1] }], [1, 1], 2, 1), null);
assert.deepEqual(oTrong(Array.from({ length: 8 }, (_, i) => ({ x: i, y: 0, c: [1, 1] })), [1, 1], 8, 1), null);
const kin = Array.from({ length: 32 }, (_, i) => ({ x: i % 8, y: (i / 8) | 0, c: [1, 1] }));
assert.equal(oTrong(kin, [1, 1], 8, 4), null);

console.log("V5 mobile: header/tab/action/chat/map/settings-giangho/landscape + target 44px + giao dịch list-view đạt");
