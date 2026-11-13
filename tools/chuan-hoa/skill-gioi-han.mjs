// Sinh giới hạn chiêu/điểm cho MÁY CHỦ kiểm khi lưu nhân vật (PUT /api/nv).
//   node tools/chuan-hoa/skill-gioi-han.mjs --sinh   -> backend/src/skill-gioi-han.json
//
// Nguồn: assets/web/skill/skills.json (req/max từng chiêu + danh sách chiêu theo phái) và hằng số
// trong src/game/rules.js: PTS_PER_LEVEL = 5, SKILL_PTS_PER_LEVEL = 1, LUYEN = chiêu luyện (sách
// 90/120 có `exp === 1`, không tốn điểm kỹ năng).
import fs from "node:fs";
import path from "node:path";
import { docJson, CO, WEB, NGAY } from "./lib.mjs";

const S = docJson("assets/web/skill/skills.json");
const maxChieu = 20, ptsMoiCap = 5, skPtsMoiCap = 1;

const chieu = {}, luyen = new Set(), fac = {};
for (const [id, s] of Object.entries(S.skills || {})) {
  // Quyền pháp phổ thông có MaxLevel40 trong server1; trần20 của web
  // chỉ áp dụng các chiêu còn lại. g.max là giới hạn đã chốt cho từng chiêu.
  const starter = +id >= 445 && +id <= 449 || +id >= 534 && +id <= 538;
  chieu[id] = { max: Math.min(starter ? 40 : maxChieu, Number(s.max) || maxChieu), req: Number(s.req) || 0 };
  if (+id >= 534 && +id <= 538 && s.exp === 1) luyen.add(+id);
}
for (const f of S.factions || []) {
  fac[f.id] = [...(f.skills || [])];
  for (const id of Object.values(f.books || {}).flat()) {
    const s = (S.skills || {})[String(id)];
    if (s && s.exp === 1) luyen.add(Number(id));
  }
}
const G = { maxChieu, ptsMoiCap, skPtsMoiCap, fac, luyen: [...luyen].sort((a, b) => a - b), chieu };
console.log(`[skill-gioi-han] ${Object.keys(chieu).length} chiêu, ${fac ? Object.keys(fac).length : 0} phái, ${G.luyen.length} chiêu luyện`);

if (CO.sinh) {
  const f = path.join(WEB, "backend/src/skill-gioi-han.json");
  fs.writeFileSync(f, JSON.stringify({ _nguon: "assets/web/skill/skills.json + src/game/rules.js (tools/chuan-hoa/skill-gioi-han.mjs --sinh)", _ngay: NGAY, ...G }));
  console.log(`[skill-gioi-han] --sinh: ghi backend/src/skill-gioi-han.json (${(fs.statSync(f).size / 1024).toFixed(0)} KB)`);
}
