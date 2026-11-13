// Sinh dữ liệu quân Phong Hỏa cho máy chủ từ assets/data/phong-hoa.json (client PC gốc).
// Chỉ lấy phần máy chủ cần: đường đi, điểm sinh, mốc xe, mẫu quái, vị trí chủ soái/thần binh.
//   node tools/chuan-hoa/phong-hoa-quan.mjs --sinh
import fs from "node:fs";
import path from "node:path";
import { docJson, CO, WEB, NGAY } from "./lib.mjs";

const P = docJson("assets/data/phong-hoa.json");
const out = {
  _nguon: "assets/data/phong-hoa.json (client settings\\maps\\newcitydefence)",
  _ngay: NGAY,
  bai: P.bai,
  duong: P.duong,
  sinh: P.sinh,
  xeToi: P.xeToi,
  chuSoai: P.chuSoai,
  thanBinh: P.thanBinh,
  mau: P.mau,
};
console.log(`[phong-hoa-quan] ${out.duong.length} đường, ${out.sinh.map((r) => r.length)} điểm sinh, xe tại ${out.xeToi.join("/")}`);
if (CO.sinh) {
  fs.writeFileSync(path.join(WEB, "backend/src/phong-hoa-quan.json"), JSON.stringify(out));
  console.log("[phong-hoa-quan] --sinh: ghi backend/src/phong-hoa-quan.json");
}
