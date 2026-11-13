// Mảng 3 — Kinh nghiệm và cấp. Nguồn chuẩn: settings\npc\player\level_exp.txt (engine đọc tệp này — chuỗi trong jx_linux_y),
// settings\npc\player\PKPunish.txt, script\npclevelscript\*.lua (EXP mỗi quái), settings\gamesetting.ini [ServerConfig] ExpRate.
// Web: backend/src/exp-table.json, assets/data/char.json (exp), backend/src/api/nhip.js + gioihan.js (EXP mỗi quái), src/game/rules.js (DEATH).
// node tools/chuan-hoa/kinh-nghiem.mjs [--kiem|--sinh]   --sinh: ghi lại exp-table.json + char.json.exp từ level_exp.txt nếu lệch
import { bangPc, iniPc, docJson, docWeb, ghiBaoCao, bangMd, pct, tomTat, CO, NGAY, npcKey, WEB } from "./lib.mjs";
import fs from "node:fs"; import path from "node:path";

const le = bangPc("settings/npc/player/level_exp.txt");
const pcNeed = le.rows.map((r) => Number(r._c[1])).filter((x) => x > 0);
const webTab = docJson("backend/src/exp-table.json");
const chr = docJson("assets/data/char.json");
let khopTab = 0, khopChr = 0; const lech = [];
for (let i = 0; i < pcNeed.length; i++) {
  if (webTab[i] === pcNeed[i]) khopTab++; else lech.push([i + 1, pcNeed[i], webTab[i], "exp-table.json"]);
  if (chr.exp[i] === pcNeed[i]) khopChr++; else lech.push([i + 1, pcNeed[i], chr.exp[i], "char.json"]);
}
// phạt chết
const pk = bangPc("settings/npc/player/PKPunish.txt"), r0 = pk.rows[0]._c;
const rules = docWeb("src/game/rules.js"), m = /DEATH = \{ expPermille: (\d+), expCap: (\d+), goldPermille: (\d+)/.exec(rules);
const chet = [["Mất EXP (‰ EXP cấp)", r0[1], m && m[1]], ["Trần mất EXP", r0[7], m && m[2]], ["Mất tiền mang theo (‰)", r0[2], m && m[3]]];
const chetKhop = chet.filter(([, a, b]) => Number(a) === Number(b)).length;
// EXP mỗi quái theo máy chủ PC: trung vị trên các mẫu quái mà web dùng (monsters.json), hệ 0
const npcs = bangPc("settings/npcs.txt").rows;
const mobs = Object.keys(docJson("assets/data/mobstats.json").mobs).map(Number);
const expRate = Number((iniPc("settings/gamesetting.ini").ServerConfig || {}).ExpRate || 100);
const gh = docWeb("backend/src/gioihan.js"); const g = /exp: \{ killNen: (\d+), killMoiCap: (\d+)/.exec(gh);
const killWeb = (L) => Number(g[1]) + Number(g[2]) * L;
const expPc = (L) => { const v = mobs.map((id) => npcs[id]).filter((r) => r && r.Kind === "0").map((r) => { try { return npcKey(r, 0, L, "Exp"); } catch { return null; } }).filter((x) => x > 0).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] || 0; };
const dong = []; let tongPc = 0, tongWeb = 0, tongPc90 = 0, tongWeb90 = 0;
for (let L = 1; L <= 150; L++) {
  const e = expPc(L), ePc = Math.floor((e * expRate) / 100), kPc = ePc ? pcNeed[L - 1] / ePc : Infinity, kW = killWeb(L);
  tongPc += kPc; tongWeb += kW; if (L < 90) { tongPc90 += kPc; tongWeb90 += kW; }
  if (L <= 10 || L % 10 === 0) dong.push([L, pcNeed[L - 1].toLocaleString("vi"), e, ePc, Math.round(kPc).toLocaleString("vi"), kW, (kPc / kW).toFixed(1) + "×"]);
}
const kq = tomTat("kinh-nghiem", { capPC: pcNeed.length, expTable: `${khopTab}/${pcNeed.length}`, charExp: `${khopChr}/${pcNeed.length}`, phatChet: `${chetKhop}/3`, quaiDen90_PC: Math.round(tongPc90), quaiDen90_web: tongWeb90 });
if (CO.sinh && lech.length) {
  fs.writeFileSync(path.join(WEB, "backend/src/exp-table.json"), JSON.stringify(pcNeed));
  console.log("đã ghi exp-table.json từ level_exp.txt");
}
const md = `# Chi tiết mảng 3 — Kinh nghiệm và cấp

Sinh bởi \`tools/chuan-hoa/kinh-nghiem.mjs\` ngày ${NGAY}. Nguồn chuẩn: \`settings\\npc\\player\\level_exp.txt\` (engine \`jx_linux_y\` nạp đúng tên tệp này; \`level_exp_2006.txt\` không được nạp), \`PKPunish.txt\`, \`script\\npclevelscript\\*.lua\`, \`gamesetting.ini\`.

## 1. Bảng EXP lên cấp (so 100%, ${pcNeed.length} cấp)

| Web | Khớp | Lệch |
|---|---|---|
| \`backend/src/exp-table.json\` (máy chủ web tính cấp) | ${khopTab}/${pcNeed.length} (${pct(khopTab, pcNeed.length)}) | ${pcNeed.length - khopTab} |
| \`assets/data/char.json\` \`exp\` (client hiển thị thanh EXP) | ${khopChr}/${pcNeed.length} (${pct(khopChr, pcNeed.length)}) | ${pcNeed.length - khopChr} |

${lech.length ? bangMd(["Cấp", "PC", "Web", "Tệp"], lech) : "Không có cấp nào lệch."}

## 2. Phạt khi chết (PKPunish.txt dòng PK 0 so \`rules.js\` \`DEATH\`)

${bangMd(["Mục", "PC", "Web"], chet)}

## 3. EXP mỗi quái và số quái cần giết mỗi cấp

- PC: EXP của quái = \`GetNpcKeyData(hệ, cấp, "Exp", ExpParam1..3)\` trong LevelScript của dòng \`npcs.txt\` (chạy bằng trình Lua \`tools/chuan-hoa/lua.mjs\`), nhân \`ExpRate=${expRate}\` (giả định đơn vị % — \`script\\global\\offlinelive.lua\` chia \`GetNpcExpRate()/100\`). Số dưới đây là **trung vị** trên ${mobs.length} mẫu quái web đang dùng (cột Kind=0), hệ Kim.
- Web: \`nhip.js\` **bỏ qua EXP của quái**, mỗi quái cùng cấp = 1/(${g[1]} + ${g[2]}×cấp) thanh EXP (\`gioihan.js GH.exp\`), boss ×6, tinh anh ×2, sát thủ ×8.
- Chưa kiểm chứng: hệ số chênh cấp người–quái của engine (\`KPlayer\` trong binary, không có trong script/settings); web chỉ chặn cấp quái ≤ cấp người + \`vuotCapQuai\`.

${bangMd(["Cấp", "EXP cần (PC)", "EXP/quái PC (trung vị)", "× ExpRate", "Số quái/cấp PC", "Số quái/cấp web", "PC/web"], dong)}

**Tổng số quái cùng cấp để từ cấp 1 lên 90:** PC ≈ ${Math.round(tongPc90).toLocaleString("vi")} · web = ${tongWeb90.toLocaleString("vi")} (web nhanh hơn ≈ ${(tongPc90 / tongWeb90).toFixed(1)}×). Đây là **lệch có chủ đích** (mục tiêu "cấp 90 trong 1–2 tuần", HANDOFF §11 mục 2) — không sửa về PC.

## 4. Kết luận

- Bảng EXP và phạt chết: khớp ${khopTab === pcNeed.length && khopChr === pcNeed.length && chetKhop === 3 ? "100%" : "chưa đủ — xem bảng lệch"}.
- Nhịp EXP/quái: lệch có chủ đích (mức chênh ở bảng trên).
`;
ghiBaoCao("chi-tiet-kinh-nghiem.md", md);
export default kq;
