// Nối 4 NPC Tương Dương vào bảng hàng thật (route npc-hang): sửa hội thoại trong assets/data/npc-them.json.
// Chạy: node tools/giai-ma-map/noi-hang-npc.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const F = join(ROOT, "assets/data/npc-them.json");
const them = JSON.parse(readFileSync(F, "utf8"));

const NOI = {
  "s1:npcbanthattinhthao": {
    npc: "thao-duoc",
    text: "Ta chuyên cung cấp thảo dược và thu mua Sát Thủ Giản. Ngươi muốn gì?",
    opt: "Mở cửa hàng thảo dược",
  },
  "s1:npcdoiruou": {
    npc: "tuy-tien",
    text: "Ngươi mang đủ nguyên liệu chứ? Ta ghép 100 Bầu Rượu từ 200 Bao Gạo, 300 Nước tinh khiết và 100 Men rượu — miễn phí.",
    opt: "Ghép rượu / mua nguyên liệu",
  },
  "s1:npcdoidiemtk": {
    npc: "duoc-su",
    text: "Ta đổi điểm Tống Kim lấy Vân Niên Tinh Thảo.",
    opt: "Đổi điểm Tống Kim",
  },
  "s1:npcdoiphucduyen": {
    npc: "nong-dan",
    text: "Ta đổi điểm Phúc Duyên lấy Cà rốt tiên.",
    opt: "Đổi điểm Phúc Duyên",
  },
};

let n = 0;
for (const [k, v] of Object.entries(NOI)) {
  them.scripts[k] = {
    entry: "main",
    nodes: {
      main: { t: "say", text: [v.text], opts: [[v.opt, `npcHang|${v.npc}`], ["Kết thúc", null]] },
    },
  };
  n++;
}
writeFileSync(F, JSON.stringify(them), "utf8");
console.log(`nối ${n} NPC vào bảng hàng; scripts tổng: ${Object.keys(them.scripts).length}`);
for (const k of Object.keys(NOI)) console.log(" ", k, "->", them.scripts[k].nodes.main.opts[0][1]);
