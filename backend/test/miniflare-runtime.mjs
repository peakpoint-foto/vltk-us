// Nạp miniflare cho các test runtime (label `workerd`).
// Các test lấy `convertV4MiniflareOptions` từ miniflare, nhưng hàm đó không có trong bản 3.x
// lẫn 4.x đã phát hành, nên helper này cung cấp nó. Options các test truyền vào đều là kiểu
// miniflare 3 (`modules`, `script`, `d1Databases`, `durableObjects`, `serviceBindings`) và
// miniflare 4 vẫn nhận, nên chỉ cần quy đổi lưu trữ bền (`resourcePersistencePath`).
// Bản ghim CI là miniflare 4 (workerd mới nạp lại alarm DO đã lưu sau khi khởi động lại; bản 3.x
// không làm vậy nên các test restart sn-*/mcv-* không thể đạt).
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
const chinh = Number(phienBan.split(".")[0]);
if (chinh !== 3 && chinh !== 4) throw new Error(`miniflare ${phienBan || "?"} chưa được kiểm chứng; dùng 3.x hoặc 4.x`);

export const Miniflare = mf.Miniflare;
// `resourcePersistencePath` không phải option của miniflare: bị bỏ qua thì D1/DO mất dữ liệu khi test
// khởi động lại Worker (lỗi "no such table"). 4.x: `defaultPersistRoot`; 3.x: các option `*Persist`
// dùng chung (cấp trên cùng), mỗi loại một thư mục con.
const LOAI_PERSIST = ["d1Persist", "durableObjectsPersist", "kvPersist", "r2Persist", "cachePersist"];
function chuyenOptions(options) {
  const { resourcePersistencePath: duongDan, ...con } = options;
  if (!duongDan) return options;
  if (chinh >= 4) return { ...con, defaultPersistRoot: duongDan };
  return { ...con, ...Object.fromEntries(LOAI_PERSIST.map((k) => [k, join(duongDan, k)])) };
}
export const convertV4MiniflareOptions =
  typeof mf.convertV4MiniflareOptions === "function" ? mf.convertV4MiniflareOptions : chuyenOptions;
