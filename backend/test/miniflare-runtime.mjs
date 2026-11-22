// Nạp miniflare cho các test runtime (label `workerd`).
// Trước đây mỗi test tự dựng đường dẫn và lấy `convertV4MiniflareOptions` từ miniflare;
// hàm đó không tồn tại trong miniflare 3.20241106.2 (bản CI ghim) nên cả bộ 38 test
// chết ngay ở dòng import. Options các test truyền vào đều là kiểu miniflare 3
// (`modules`, `script`, `d1Databases`, `durableObjects`, `serviceBindings`), nên với 3.x
// chỉ cần trả nguyên options. Miniflare 4 đổi cấu trúc options — báo lỗi rõ thay vì chạy sai.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const goc = process.env.AUDIT_TOOL_MODULES;
const chiDinh = process.env.AUDIT_MINIFLARE;
const require = createRequire(goc ? join(goc, "_miniflare_runtime.cjs") : import.meta.url);

let mf;
try {
  mf = require(chiDinh || "miniflare");
} catch (e) {
  throw new Error("test runtime cần miniflare: đặt AUDIT_TOOL_MODULES (hoặc AUDIT_MINIFLARE) — " + e.message);
}

// Đọc version của đúng bản vừa nạp: AUDIT_MINIFLARE có thể trỏ sang thư mục khác AUDIT_TOOL_MODULES.
let phienBan = "";
const goiY = chiDinh ? join(dirname(chiDinh), "..", "..", "package.json") : "miniflare/package.json";
try { phienBan = String(require(goiY).version || ""); } catch { /* package exports chặn hoặc đường dẫn lạ */ }
if (Number(phienBan.split(".")[0]) >= 4)
  throw new Error(`miniflare ${phienBan} không nhận options kiểu cũ; bộ test runtime ghim miniflare 3.x`);

export const Miniflare = mf.Miniflare;
// 3.x nhận thẳng options, trừ `resourcePersistencePath` (kiểu miniflare 4): bản 3 bỏ qua tuỳ chọn này nên D1/DO không được
// lưu ra đĩa và mọi test "khởi động lại workerd trên cùng đĩa" mất sạch bảng ("no such table"). Ánh xạ sang tuỳ chọn từng loại tài nguyên của 3.x.
// Nếu bản miniflare có hàm chuyển đổi riêng thì dùng nó.
const sangBan3 = (options) => {
  const { resourcePersistencePath: goc, ...con } = options || {};
  if (!goc) return options;
  const g = String(goc);
  return { ...con, kvPersist: join(g, "kv"), d1Persist: join(g, "d1"), r2Persist: join(g, "r2"), cachePersist: join(g, "cache"), durableObjectsPersist: join(g, "do") };
};
export const convertV4MiniflareOptions =
  typeof mf.convertV4MiniflareOptions === "function" ? mf.convertV4MiniflareOptions : sangBan3;
