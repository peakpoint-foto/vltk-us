// Đặt NPC cho 5 thành theo bảng Lua của server PC (tools/giai-ma-map/npc-lua.json) vào assets/data/npc-them.json.
// Quy tắc: toạ độ ô × 32 = px web; nếu ô đó bị chặn (jmo) thì kéo về ô đi được gần nhất (bán kính 12 ô) và ghi lại.
// NPC nào web đã có handler -> gắn cờ (sat/pq/vd...); chưa có hệ -> hội thoại ghi rõ "chờ hệ X" (không NPC câm).
// Chạy: node tools/giai-ma-map/sinh-npc-thanh.mjs [--kiem]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { docFull } from "../chuan-hoa/lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const NPCTHEM = join(ROOT, "assets/data/npc-them.json");
const IDX = join(ROOT, "assets/web/map/full/index.json");
const KIEM = process.argv.includes("--kiem");

const lua = JSON.parse(readFileSync(join(ROOT, "_giai-ma-map/npc-lua.json"), "utf8"));
const res = JSON.parse(readFileSync(join(ROOT, "_giai-ma-map/npcres.json"), "utf8"));
const idx = docFull();
const them = JSON.parse(readFileSync(NPCTHEM, "utf8"));

// ---- bảng phân loại: script -> { ten, key, text, opt (nhãn), act (hàm|node), choHe (lý do) } ----
// act: tên hàm func(id) trong main.js; "choHe" = chỉ hiện lý do chưa làm
const BANG = {
  "nieshichen.lua": { ten: "Nhiếp Thí Trần", co: "sat", text: "Ta là sát thủ chuyên săn trùm. Ngươi có gan theo ta?" },
  "hoanbaocau.lua": {
    ten: "Hoàng Bảo Câu", text: "Bảo câu đổi bảo vật — ngươi có bảo câu (đồ câu) mang tới không?",
    opt: "Đổi bảo câu", choHe: "PC dùng vật phẩm <bảo câu> (hệ câu cá/nghề) chưa có ở bản web."
  },
  "thorensieunhan.lua": {
    ten: "Thợ Kim Hoàng", text: "Ta rèn trang bị Hoàng Kim thành bậc cao hơn.",
    opt: "Nâng trang bị Hoàng Kim", choHe: "PC cần bảng phôi/nguyên liệu Hoàng Kim theo bậc (hệ nâng trang bị vàng) — bản web chưa có."
  },
  "vuadidung.lua": {
    ten: "Bậc Thầy Dị Dung", text: "Ta đổi dung mạo, kiểu tóc cho ngươi — cần Dị Dung Đan.",
    opt: "Đổi dung mạo", choHe: "PC cần vật phẩm Dị Dung + bảng kiểu hình; bản web chưa có hệ ngoại hình."
  },
  "npcdoidiemtk.lua": {
    ten: "Dược Sư Thần Bí", text: "Ta đổi điểm Tống Kim lấy Vân Niên Tinh Thảo, và thu mua bí kíp lấy điểm.",
    opt: "Đổi điểm Tống Kim", choHe: "PC đổi <điểm Tống Kim> lấy vật phẩm 5119; bản web chưa có điểm Tống Kim trong túi + vật phẩm này."
  },
  "npcdoiphucduyen.lua": {
    ten: "Nông Dân Đảo Đào Hoa", text: "Ta đổi điểm Phúc Duyên lấy Cà rốt tiên và thu mua vật phẩm lấy điểm.",
    opt: "Cửa hàng Phúc Duyên", act: "phucDuyenShop", note: "PC đổi điểm ↔ Cà rốt; web dùng cửa hàng Phúc Duyên (shop 93) có sẵn"
  },
  "npcphangiai.lua": {
    ten: "Thợ Rèn Truyền Thuyết", text: "Ta giám định trang bị chưa rõ thuộc tính.",
    opt: "Giám định", choHe: "PC có hệ <trang bị chưa giám định> + bảng tỉ lệ; bản web chưa có."
  },
  "npcbanthattinhthao.lua": {
    ten: "Thảo Dược Tỷ Tỷ", text: "Ta bán Thảo Dược 10 vạn lượng/cây và thu mua Sát Thủ Giản cùng giá.",
    opt: "Mua / bán thảo dược", choHe: "PC dùng vật phẩm Thảo Dược (5118) và Sát Thủ Giản (400) — bản web chưa có hai vật phẩm này."
  },
  "npctinsu.lua": {
    ten: "Công Trạng Quan", text: "Ta ghi công trạng của ngươi trong chiến sự.",
    opt: "Xem công trạng", choHe: "PC gắn với hệ Công Thành Chiến (điểm công trạng) — bản web chưa có."
  },
  "chaoco.lua": {
    ten: "Cột Cờ", text: "Cờ thành — nơi đăng ký chiến sự của thành.",
    opt: "Xem cột cờ", choHe: "PC thuộc Công Thành Chiến / Quốc chiến — bản web chưa có."
  },
  "npcdoiruou.lua": {
    ten: "Túy Tiên", text: "Ta ghép 100 Bầu Rượu từ 200 Bao Gạo, 300 Nước tinh khiết và 100 Men rượu (miễn phí).",
    opt: "Ghép 100 Bầu Rượu", choHe: "PC dùng Bầu Rượu/Gạo/Nước/Men (nghề nấu rượu) — bản web chưa có các vật phẩm này."
  },
  "npcghephuyentin.lua": {
    ten: "Thợ Rèn Huyền Tinh", text: "Ta ghép 2 viên Huyền Tinh cùng cấp thành 1 viên cấp cao hơn (cấp 10: 35%).",
    opt: "Ghép huyền tinh", choHe: "PC dùng Huyền Tinh Khoáng Thạch (item 147, cấp 1–10) — bản web chưa có."
  },
  "npcvodanh.lua": {
    ten: "Thương Nhân Vô Danh", text: "Ta bán thứ người khác không bán.",
    opt: "Xem hàng", choHe: "PC mở bảng hàng riêng theo mốc thời gian — bản web chưa có bảng hàng này."
  },
  "npcvosong.lua": {
    ten: "Thợ Rèn Vô Song", text: "Ta nâng trang bị Vô Danh → Càn Khôn → Vô Song.",
    opt: "Nâng bậc trang bị", choHe: "PC cần bộ trang bị Vô Danh/Càn Khôn + Càn Khôn Liên Hoa/Nhật Thạch/Ban Cổ Thạch — bản web chưa có."
  },
  "npc_trangbi_dong.lua": {
    ten: "Thương Nhân Trang Bị", text: "Ta bán trang bị Định Quốc, An Bang, Nhu Tình, Hiệp Cốt và Thiên Hoàng bằng Tiền Đồng.",
    opt: "Xem trang bị", act: "npcVang|tien-dong"
  },
  "npc_tho_luyen_doxanh.lua": {
    ten: "Thợ Luyện Đồ Xanh", text: "Ta luyện đồ xanh thành bậc cao hơn.",
    opt: "Luyện đồ xanh", choHe: "PC cần bảng phôi đồ xanh + tỉ lệ — bản web chưa có."
  },
  "dialog_npc.lua": {
    ten: "Tiếp Dẫn Công Thành Chiến", text: "Đây là cửa vào Công Thành Chiến.",
    opt: "Vào Công Thành Chiến", choHe: "Hệ Công Thành Chiến (7 thành) chưa có ở bản web."
  },
  "npchotrotanthu.lua": {
    ten: "Thần Tiên Tỷ Tỷ", text: "Ta phát thưởng thăng cấp cho tân thủ.",
    opt: "Nhận thưởng thăng cấp", act: "thuongCap", note: "dùng route thưởng thăng cấp có sẵn (mốc 50/60/70/80/100/120)"
  },
  "tieudaotu.lua": {
    ten: "Tiêu Dao Tử", text: "Tiêu Dao Tử — kẻ ngao du thiên hạ.",
    opt: "Nói chuyện", choHe: "PC mở hệ Tiêu Dao (nhiệm vụ/võ học riêng, 41 KB script) — bản web chưa có."
  },
  "帮会接引人.lua": {
    ten: "Người hướng dẫn bang hội", text: "Bang hội — nơi quy tụ huynh đệ.",
    opt: "Về bang hội", choHe: "Hệ Bang hội chưa có ở bản web (PC dùng NPC này để vào bang)."
  },
  "路人_龙五.lua": {
    ten: "Long Ngũ", text: "Long Ngũ — ta có việc cho ngươi.",
    opt: "Nhiệm vụ Sơ nhập", act: "soNhapLongNgu"
  },
  "passerby_liuyungu.lua": {
    ten: "Liễu Uẩn Cổ", text: "Nhiệm vụ Long Ngũ — nghe ta nói.",
    opt: "Nhận nhiệm vụ", choHe: "Chuỗi nhiệm vụ Long Ngũ chưa có ở bản web."
  },
  "enemy_ruanmingyuan.lua": { ten: "Nguyễn Minh Viễn", text: "Nhiệm vụ nhánh phe Tà.", opt: "Nói chuyện", choHe: "Nhiệm vụ nhánh (Long Ngũ) chưa có ở bản web." },
  "enemy_shengyin.lua": { ten: "Thịnh Doãn", text: "Nhiệm vụ nhánh phe Tà.", opt: "Nói chuyện", choHe: "Nhiệm vụ nhánh (Long Ngũ) chưa có ở bản web." },
  "enemy_panrulong.lua": { ten: "Phan Như Long", text: "Nhiệm vụ nhánh phe Chính.", opt: "Nói chuyện", choHe: "Nhiệm vụ nhánh (Long Ngũ) chưa có ở bản web." },
  "enemy_yuxiangjin.lua": { ten: "Du Tương Tần", text: "Nhiệm vụ nhánh phe Chính.", opt: "Nói chuyện", choHe: "Nhiệm vụ nhánh (Long Ngũ) chưa có ở bản web." },
  "passerby_aoyunzong.lua": { ten: "Ngạo Vân Tông", text: "Nhiệm vụ nhánh phe Chính.", opt: "Nói chuyện", choHe: "Nhiệm vụ nhánh (Long Ngũ) chưa có ở bản web." },
  "路人_公子笑.lua": { ten: "Công Tử Tiếu", text: "Nhiệm vụ nhánh phe Chính.", opt: "Nói chuyện", choHe: "Nhiệm vụ nhánh (Long Ngũ) chưa có ở bản web." },
  "passerby_tuoba.lua": { ten: "Thác Bạt Hoài Xuyên", text: "Nhiệm vụ Long Ngũ.", opt: "Nói chuyện", choHe: "Chuỗi nhiệm vụ Long Ngũ chưa có ở bản web." },
  "nationalwar\\npc.lua": { ten: "Nội các thượng thư", text: "Quốc chiến — việc lớn của triều đình.", opt: "Xem quốc chiến", choHe: "Hệ Quốc chiến chưa có ở bản web." },
  "yandibaozang_main.lua": { ten: "Bình Bình cô nương", co: "vd", text: "Viêm Đế bảo tàng — nơi thử thách." },
  "npc_enter.lua": { ten: "Thần Tài", co: "pq", text: "Phú Quý Cẩm Hạp — thử vận may." },
  "npc_thang9.lua": { ten: "Sứ Giả Quốc Khánh", text: "Sự kiện Quốc Khánh (tháng 9).", opt: "Xem sự kiện", choHe: "Sự kiện theo tháng chưa có ở bản web." },
  "npc_thang10.lua": { ten: "Hằng Nga Tiên Tử", text: "Sự kiện Trung Thu (tháng 10).", opt: "Xem sự kiện", choHe: "Sự kiện theo tháng chưa có ở bản web." },
  "npc_thang11.lua": { ten: "Tửu Dược Sư", text: "Sự kiện tháng 11.", opt: "Xem sự kiện", choHe: "Sự kiện theo tháng chưa có ở bản web." },
  "npc_thang12.lua": { ten: "Thiên Sứ Giáng Sinh", text: "Sự kiện Giáng Sinh (tháng 12).", opt: "Xem sự kiện", choHe: "Sự kiện theo tháng chưa có ở bản web." },
};

const base = (s) => s.split("\\").pop().toLowerCase();
// tên tệp trong autoexec.lua là GBK bị đọc thành latin-1 -> chuẩn hoá lại
const GBK = new TextDecoder("gbk");
const chuan = (s) => {
  const b = s.split("\\").pop().toLowerCase();
  if (!/[\u0080-\u00ff]/.test(b)) return b;
  try { return GBK.decode(Buffer.from(b, "latin1")); } catch { return b; }
};
// chuẩn hoá CẢ đường dẫn (dùng để so khớp bảng BANG)
const norm = (s) => {
  if (!/[\u0080-\u00ff]/.test(s)) return s.toLowerCase();
  try { return GBK.decode(Buffer.from(s, "latin1")).toLowerCase(); } catch { return s.toLowerCase(); }
};
const TAT = ["jx_web", "shengdan_jieri2008"];         // công tắc TẮT trong cfg_server.lua -> không đưa vào web
const MAP_ID = { 78: "c78", 1: "c1", 11: "c11", 53: "c53", 37: "c37" };

// jmo để kiểm ô đi được
function jmoCua(id) {
  const j = idx.jmo[MAP_ID[id]];
  if (!j) return null;
  const bits = Buffer.from(j.obs, "base64");
  return { gw: j.gw, gh: j.gh, bit: (cx, cy) => (cx < 0 || cy < 0 || cx >= j.gw || cy >= j.gh ? 1 : (bits[(cy * j.gw + cx) >> 3] >> ((cy * j.gw + cx) & 7)) & 1) };
}

// ô đi được gần nhất (bán kính 2 ô — giữ sát vị trí PC, chỉ né ô bị chặn)
function snap(m, cx, cy) {
  if (!m.bit(cx, cy)) return [cx, cy];
  let best = null, bd = Infinity;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const X = cx + dx, Y = cy + dy;
    if (m.bit(X, Y)) continue;
    const d = Math.hypot(dx, dy * 2);
    if (d < bd) { bd = d; best = [X, Y]; }
  }
  return best || [cx, cy];
}

const bao = [];
let tongDat = 0, tongChuyen = 0;
for (const id of [78, 1, 11, 53, 37]) {
  const m = jmoCua(id);
  const rows = lua.filter((r) => r.map === id);
  them.maps[id] = them.maps[id] || [];
  const daCo = new Set(them.maps[id].filter((e) => e.tpl).map((e) => `${e.tpl}@${e.x},${e.y}`));  // chỉ để bỏ trùng với tệp CŨ
  for (const r of rows) {
    if (r.cond && TAT.some((t) => r.cond.includes(t))) continue;      // công tắc tắt
    const khoa = norm(r.script);                                        // cả đường dẫn, đã chuẩn hoá GBK
    const meta = Object.entries(BANG).find(([k]) => khoa.endsWith(k.toLowerCase()))?.[1];
    if (!meta) { bao.push(`!! ${id} tpl ${r.tpl}: chưa có mô tả cho ${base(r.script)}`); continue; }
    const rs = res[String(r.tpl)] || {};
    const [rx, ry] = idx.maps[MAP_ID[id]].client.region;
    let cx = r.x, cy = r.y;
    if (m) [cx, cy] = snap(m, r.x - rx * 16, r.y - ry * 32).map((v, i) => v + (i ? ry * 32 : rx * 16));
    if (daCo.has(`${r.tpl}@${cx * 32},${cy * 32}`)) continue;          // đã có đúng NPC này trong tệp
    if (cx !== r.x || cy !== r.y) tongChuyen++;
    const e = { tpl: r.tpl, res: rs.res || "passerby001", name: meta.ten, x: cx * 32, y: cy * 32, script: "s1:" + (meta.key || base(r.script).replace(/\.lua$/, "")), kind: "talk", nguon: "pc-lua" };
    if (meta.co) e[meta.co] = 1;
    them.maps[id].push(e);
    tongDat++;

    // hội thoại (NPC có cờ xử lý riêng trong main.js thì không cần)
    if (meta.co) continue;
    const key = e.script;
    const nodeChua = meta.choHe ? {
      t: "talk",
      text: [`<color=yellow>${meta.ten}<color> — ${meta.choHe}`, "Bản PC có chức năng này; bản web sẽ mở khi hệ đó xong."],
    } : null;
    const opts = [];
    if (meta.act) opts.push([meta.opt || "Nói chuyện", meta.act]);
    else if (meta.choHe) opts.push([meta.opt || "Hỏi chức năng", "chuaMo"]);
    opts.push(["Kết thúc", null]);
    const nodes = { main: { t: "say", text: [meta.text], opts } };
    if (nodeChua) nodes.chuaMo = nodeChua;
    them.scripts[key] = { entry: "main", nodes };
  }
}

if (!KIEM) writeFileSync(NPCTHEM, JSON.stringify(them), "utf8");
console.log(bao.length ? bao.join("\n") : "(không có mục nào thiếu mô tả)");
console.log(`đặt ${tongDat} NPC (kéo về ô đi được: ${tongChuyen}) | tổng NPC trong npc-them: ${Object.values(them.maps).reduce((a, b) => a + b.length, 0)}`);
for (const id of [78, 1, 11, 53, 37]) console.log(`  map ${id}: ${them.maps[id].length} NPC`);
