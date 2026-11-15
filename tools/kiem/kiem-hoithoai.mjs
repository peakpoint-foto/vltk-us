// Kiểm đồ thị hội thoại NPC thêm: node entry tồn tại, mọi `next` và mọi lựa chọn trỏ tới node hoặc hàm có thật.
// Chạy: node tools/kiem/kiem-hoithoai.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const them = JSON.parse(readFileSync(join(ROOT, "assets/data/npc-them.json"), "utf8"));
const dlg = JSON.parse(readFileSync(join(ROOT, "assets/data/npcdialog.json"), "utf8"));
const main = readFileSync(join(ROOT, "src/game/main.js"), "utf8");

// các hàm func(id) có thật trong main.js
const acts = new Set();
for (const m of main.matchAll(/id === "([A-Za-z][\w:]*)"|id === "([A-Za-z][\w:]*)"/g)) acts.add(m[1] || m[2]);
const reId = /id === "([A-Za-z][\w:]*)"|id === "([A-Za-z][\w:]*)"/g;
for (const m of main.matchAll(reId)) acts.add(m[1] || m[2]);
// Handler dạng tiền tố phải có thật trong main.js, tránh danh sách thủ công
// bỏ sót các chức năng đã nối (npcVang, npcSuKien...).
const prefixes = [...main.matchAll(/id\.startsWith\("([^"]+)"\)/g)].map((m) => m[1]);
const dong = (a) => prefixes.some((p) => a.startsWith(p)) || /^[A-Za-z]+:\d+$/.test(a) || /^(BanBai|KhuLuyenCong|MoPassRuong)/.test(a);

let loi = 0, nut = 0, sc = 0;
for (const [k, s] of Object.entries(them.scripts)) {
  if (!s || !s.nodes) continue;
  sc++;
  const nodes = s.nodes;
  if (s.entry && !nodes[s.entry]) { console.log("THIẾU node entry:", k, s.entry); loi++; }
  for (const [nk, n] of Object.entries(nodes)) {
    for (const [nhan, act] of n.opts || []) {
      nut++;
      if (act == null) continue;
      if (typeof act !== "string") continue;
      if (nodes[act] || acts.has(act) || dong(act)) continue;
      console.log(`act lạ: ${k} [${nk}] -> "${act}" (${nhan})`);
      loi++;
    }
    if (n.next && !nodes[n.next]) { console.log(`next thiếu node: ${k} [${nk}] -> ${n.next}`); loi++; }
  }
}
console.log(`hội thoại: ${sc} script, ${nut} lựa chọn | lỗi: ${loi}`);
process.exit(loi ? 1 : 0);
