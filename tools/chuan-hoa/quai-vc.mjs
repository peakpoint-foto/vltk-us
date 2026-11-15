// Sinh cấu hình "quái có võ công" do MÁY CHỦ quyết (trước đây client tự dùng bảng của nó,
// luat().quaiVoCong = {} nên thực tế quái không ra chiêu — mất cân bằng mà không kiểm soát được).
//
//   node --import ./backend/test/register.mjs tools/chuan-hoa/quai-vc.mjs --sinh
//
// Nguồn: assets/web/skill/skills.json (factions[].series / tiers 10–70 / books 90-120-150).
// Hình dạng phải khớp thứ client đọc (vocong.js `ganVoCong` / `quaiChieuLuotNay`):
//   phai[series] = [khoá phái, …]            — chọn phái theo mã quái + hệ
//   chieu1x[phái] = [mã chiêu, …]            — quái thường
//   chieu6x[phái] = [mã chiêu, …]            — trầm / boss sát thủ
//   capChieu = cấp quái / capChieu (1..20), tanSuat = [[cấp dưới, % ra chiêu]], choangLoi
import fs from "node:fs";
import path from "node:path";
import { docJson, CO, WEB, NGAY } from "./lib.mjs";

const S = docJson("assets/web/skill/skills.json");
const F = S.factions || [];
const co = (id) => !!S.skills[String(id)];

const phai = {}, chieu1x = {}, chieu6x = {}, voCong = [];
for (const f of F) {
  voCong.push(f.key);
  (phai[f.series] = phai[f.series] || []).push(f.key);
  const thap = Object.keys(f.tiers || {}).map(Number).sort((a, b) => a - b).flatMap((t) => f.tiers[String(t)] || []);
  const cao = Object.keys(f.books || {}).map(Number).sort((a, b) => a - b).flatMap((t) => f.books[String(t)] || []);
  chieu1x[f.key] = [...new Set(thap.filter(co))];
  chieu6x[f.key] = [...new Set(cao.filter(co))];
}

const QVC = {
  _nguon: `assets/web/skill/skills.json (tools/chuan-hoa/quai-vc.mjs --sinh) — ${F.length} phái`,
  _ngay: NGAY,
  phai, chieu1x, chieu6x,
  capChieu: 5,                    // cấp chiêu = cấp quái / 5, kẹp 1..20 (như client cũ)
  tanSuat: [[80, 35], [999, 60]], // dưới cấp 80: 35% lượt ra chiêu; từ 80: 60% (máy chủ quyết, chỉnh 1 chỗ)
  choangLoi: 1,                   // hệ lôi có choáng
};
const soChieu = Object.values(chieu1x).reduce((a, v) => a + v.length, 0) + Object.values(chieu6x).reduce((a, v) => a + v.length, 0);
console.log(`[quai-vc] ${F.length} phái, ${soChieu} dòng chiêu, ${Object.keys(phai).length} hệ`);

if (CO.sinh) {
  const f = path.join(WEB, "backend/src/quai-vc.json");
  fs.writeFileSync(f, JSON.stringify(QVC));
  console.log(`[quai-vc] --sinh: ghi backend/src/quai-vc.json (${(fs.statSync(f).size / 1024).toFixed(0)} KB)`);
}
