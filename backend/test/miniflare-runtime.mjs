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
// Miniflare 3.x không có `resourcePersistencePath`: option lạ bị bỏ qua nên dữ liệu D1/DO không
// sống qua lần khởi động lại (test restart gặp "no such table"). Quy đổi sang các option `*Persist`
// (option dùng chung, đặt ở cấp trên cùng), mỗi loại một thư mục con. Nếu bản miniflare có hàm
// chuyển đổi riêng thì dùng nó.
const LOAI_PERSIST = ["d1Persist", "durableObjectsPersist", "kvPersist", "r2Persist", "cachePersist"];
function chuyenOptions(options) {
  const { resourcePersistencePath: goc, ...con } = options;
  if (!goc) return options;
  return { ...con, ...Object.fromEntries(LOAI_PERSIST.map((k) => [k, join(goc, k)])) };
}
export const convertV4MiniflareOptions =
  typeof mf.convertV4MiniflareOptions === "function" ? mf.convertV4MiniflareOptions : chuyenOptions;
