// Kiểm tham số LUẬT mà client đọc từ máy chủ web (svInfo().luat + GH.*): cái nào PC quy định, cái nào web tự chọn.
// Danh mục phân loại nằm ở tools/chuan-hoa/luat-danh-muc.mjs (test backend/test/luat.mjs cũng đọc file đó).
//
//   node tools/chuan-hoa/luat-web.mjs    in bảng + ghi docs/CHUAN-HOA/luat-web.md
import fs from "node:fs";
import path from "node:path";
import { svInfo } from "../../backend/src/util.js";
import { GH } from "../../backend/src/gioihan.js";
import { PC_CO, WEB_CHON } from "./luat-danh-muc.mjs";
import { WEB, NGAY } from "./lib.mjs";

const PC_ROOT = path.join(WEB, "..", "server clone", "server1");

// không bóc sâu các khối dữ liệu lớn (chỉ phân loại ở mức khoá)
const KHONG_BOC = new Set(["quaiVoCong"]);
const phang = (o, tien = "") =>
  Object.entries(o).flatMap(([k, v]) => {
    const la = v && typeof v === "object" && !Array.isArray(v);
    if (la && Object.keys(v).length && !KHONG_BOC.has(tien + k)) return phang(v, tien + k + ".");
    return [[tien + k, la ? "{}" : v]];
  });

const DS = [...phang(svInfo({}).luat), ...phang(GH)];

const coFile = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const goc of ["script", "settings"]) {
  try { coFile.push(...walk(path.join(PC_ROOT, goc)).filter((f) => /\.(lua|ini|txt)$/i.test(f))); } catch { /* thiếu thư mục */ }
}

const ketQua = DS.map(([k, v]) => {
  const pc = PC_CO[k];
  let timThay = null;
  if (pc) {
    for (const f of coFile) {
      let t; try { t = fs.readFileSync(f, "latin1"); } catch { continue; }
      if (pc.mau.test(t)) { timThay = path.relative(PC_ROOT, f); break; }
    }
  }
  const trangThai = !pc ? (WEB_CHON[k] ? "web-chon" : "CHUA-KHAI-BAO") : pc.trangThaiCoDinh || (timThay ? "pc-co" : "pc-khong-thay");
  return { khoa: k, giaTri: Array.isArray(v) ? `[${v.length} phần tử]` : v, trangThai, bangChung: timThay || pc?.ten || "", ghiChu: pc ? pc.ghiChu : WEB_CHON[k] || "" };
});

const dem = ketQua.reduce((a, r) => ((a[r.trangThai] = (a[r.trangThai] || 0) + 1), a), {});
console.log("[luat-web] tham số:", ketQua.length, JSON.stringify(dem));
for (const r of ketQua.filter((r) => r.trangThai !== "pc-co")) console.log(` ${r.trangThai.padEnd(14)} ${r.khoa.padEnd(26)} = ${String(r.giaTri).slice(0, 24)}  ${r.ghiChu}`);

const bang = ketQua.map((r) => `| \`${r.khoa}\` | ${String(r.giaTri).slice(0, 28)} | ${r.trangThai} | ${r.bangChung || "—"} | ${r.ghiChu || ""} |`).join("\n");
const md = `# Luật máy chủ web — cái nào PC quy định, cái nào web tự chọn

Sinh bởi \`tools/chuan-hoa/luat-web.mjs\` ngày ${NGAY}. Nguồn đối chiếu: \`server clone/server1/script\` + \`settings\` (${coFile.length} tệp).

Cách đọc cột **trạng thái**:
- \`pc-co\` — tìm thấy tên tham số trong script/settings PC ⇒ có cơ sở từ PC.
- \`pc-khong-thay\` — khai là của PC nhưng **không tìm thấy** trong dữ liệu đang có ⇒ số web chọn.
- \`web-chon\` — PC không quy định (chống gian lận / thiết kế nhịp chơi web / client tự dùng).
- \`CHUA-KHAI-BAO\` — tham số mới chưa phân loại ⇒ **test \`backend/test/luat.mjs\` báo đỏ**.

Tổng: ${ketQua.length} tham số — ${JSON.stringify(dem)}.

| Khoá | Giá trị | Trạng thái | Bằng chứng PC | Ghi chú |
|---|---|---|---|---|
${bang}
`;
fs.writeFileSync(path.join(WEB, "docs/CHUAN-HOA/luat-web.md"), md);
console.log("[luat-web] đã ghi docs/CHUAN-HOA/luat-web.md");
