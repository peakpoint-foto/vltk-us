// Sinh bảng đối chiếu NPC (docs/CHUAN-HOA/chi-tiet-npc.md §đợt 12/11) từ npc-them.json + npc-lua.json.
// Chạy: node tools/giai-ma-map/sinh-bang-npc.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const them = JSON.parse(readFileSync(join(ROOT, "assets/data/npc-them.json"), "utf8"));
const lua = JSON.parse(readFileSync(join(ROOT, "_giai-ma-map/npc-lua.json"), "utf8"));
const ten = { 78: "Tương Dương", 1: "Phượng Tường", 11: "Thành Đô", 53: "Ba Lăng huyện", 37: "Biện Kinh" };

const dong = [];
let n = 0;
for (const id of Object.keys(ten)) {
  const a = (them.maps[id] || []).filter((x) => x.nguon === "pc-lua");
  for (const e of a) {
    n++;
    const co = e.sat ? "Sát thủ (đã có)" : e.pq ? "Phú Quý (đã có)" : e.vd ? "Viêm Đế (đã có)" : "hội thoại";
    const chuaMo = e.script && them.scripts[e.script] && them.scripts[e.script].nodes && them.scripts[e.script].nodes.chuaMo
      ? them.scripts[e.script].nodes.chuaMo.text[0].replace(/<[^>]+>/g, "").replace(/^[^—]+—\s*/, "") : "";
    dong.push(`| ${ten[id]} (${id}) | ${e.name} | ${e.tpl} | ${e.x / 32},${e.y / 32} | ${co} | ${chuaMo || "—"} |`);
  }
}
const bang = [
  "## Đợt 12/11/2026 — NPC 5 thành theo bảng Lua của server PC",
  "",
  "Nguồn: `tools/giai-ma-map/trich-npc-lua.py` (autoexec.lua) + `npcs.txt` (mẫu/hình) + `jmo` (kiểm ô đi được).",
  "Sinh lại: `node tools/giai-ma-map/sinh-npc-thanh.mjs` · kiểm: `node tools/kiem/kiem-npc.mjs` + `node tools/kiem/kiem-hoithoai.mjs`.",
  "",
  `Tổng: **${n} NPC**, toạ độ = ô × 32 (px logic), lệch ≤ 2 ô nếu ô gốc bị chặn.`,
  "",
  "| Map | NPC | tpl | ô (x,y) | Chức năng web | Ghi chú / chờ hệ |",
  "|---|---|---|---|---|---|",
  ...dong,
  "",
  "**Không đưa vào web** (công tắc TẮT trong `cfg_server.lua`): NPC `CFG_jx_web` (Sứ Giả Hoạt Động) và `CFG_shengdan_jieri2008` (Lò Bánh/Tiểu Thiên) — đúng như spec F.1.3.",
  "",
].join("\n");

const f = join(ROOT, "docs/CHUAN-HOA/chi-tiet-npc.md");
const cu = existsSync(f) ? readFileSync(f, "utf8") : "";
const MAC = "## Đợt 12/11/2026 — NPC 5 thành";
writeFileSync(f, cu.includes(MAC) ? cu.slice(0, cu.indexOf(MAC)) + bang : cu + "\n\n" + bang, "utf8");
console.log(`ghi ${n} dòng NPC -> ${f}`);
