// Sinh dữ liệu TRANG BỊ VÀNG (Hoàng Kim môn phái hệ mới → Vô Danh → Càn Khôn → Vô Song) từ máy chủ PC:
//   settings/item/goldequip.txt (món), magicattrib_ge.txt (dòng thuộc tính), script/global/npcphangiai.lua (bảng phái / nhánh / món),
//   npcvosong.lua + npcvodanh.lua (hằng số). Bảng mã dòng thuộc tính Hoàng Kim: assets/data/attr-ge.json
//   (riêng cho magicattrib_ge.txt; attr.json chỉ dùng cho đồ xanh). Ghi:
//   assets/data/do-vang.json   — cho client (ItemDB: món hk:<id>, vật liệu ms:91xx)
//   backend/src/do-vang.json   — cho máy chủ (cấu hình NPC + khung dòng thuộc tính để tung số)
//
//   node tools/chuan-hoa/do-vang.mjs            chỉ đo
//   node tools/chuan-hoa/do-vang.mjs --sinh     ghi hai tệp
import fs from "node:fs";
import path from "node:path";
import { bangPc, docPc, docJson, tcvn, CO, WEB } from "./lib.mjs";

const ATTR = new Map(docJson("assets/data/attr.json").attrs.map((a) => [a.id, a.key]));
// Bảng RIÊNG cho magicattrib_ge.txt (Hoàng Kim). attr.json là bảng của đồ xanh; từ mã 218 trở đi
// hai bảng lệch nhau (ví dụ 218 = 抵消伤害, 222 = 忽略对方火防). Chỉ khai các mã lệch,
// mã còn lại vẫn dùng ATTR để không đổi dữ liệu cũ ngoài phạm vi đã duyệt.
const ATTR_GE = new Map(docJson("assets/data/attr-ge.json").attrs.map((a) => [a.id, a.key]));
const lua = (s) => tcvn(String(s).replace(/\\(\d{1,3})/g, (_, n) => String.fromCharCode(+n)));

// ---- món vàng ----
const ge = bangPc("\\settings\\item\\goldequip.txt");
const mg = bangPc("\\settings\\item\\magicattrib_ge.txt");
if (!ge || !mg) throw new Error("thiếu goldequip.txt / magicattrib_ge.txt");
const G = (id) => ge.rows[id - 1]; // id = số dòng dữ liệu (1-based)
const goc = docJson("assets/data/do-goc.json");
const jx = JSON.parse(fs.readFileSync(path.join(WEB, "assets/web/jxchar/jxchar.json"), "utf8")).servers["1"].looks;
const dsLook = { weapon: new Set(jx.weapon), armor: new Set(jx.armor), helm: new Set(jx.helm) };
const iconDir = path.join(WEB, "assets/web/icon");

const LOAI = { 0: "Vũ khí cận chiến", 1: "Vũ khí tầm xa", 2: "Áo", 3: "Nhẫn", 4: "Dây chuyền", 5: "Giày", 6: "Đai lưng", 7: "Mũ", 8: "Hộ uyển", 9: "Ngọc bội", 10: "Ngựa" };
const NHOM = { 0: "weapon", 1: "weapon", 2: "armor", 7: "helm" };
const MOT = new Set([32, 33, 34, 35, 36, 38, 39]);

const c = (r, i) => r._c[i] ?? "";
const nz = (v) => Number(String(v).replace("%", "")) || 0;
// vị trí cột (theo thứ tự tệp, không dùng tên tiêu đề — tiêu đề là chữ Hán GBK)
const COT = { ten: 0, genre: 1, chitiet: 2, hat: 3, spr: 4, obj: 5, w: 6, h: 7, mota: 8, hanh: 9, gia: 10, cap: 11, base: 13, req: 34, magic: 46, bo: 52 };

function lamMon(id, tier, tenPhai) {
  const r = G(id); if (!r) return null;
  const detail = nz(c(r, COT.chitiet)), genre = nz(c(r, COT.genre));
  const t = genre === 1 ? 1 : detail; // genre 1 = ám khí (vũ khí tầm xa)
  const base = [], req = [];
  for (let k = 0; k < 7; k++) {
    const ty = nz(c(r, COT.base + k * 3)); if (!ty) continue;
    const key = ATTR.get(ty); if (!key) continue;
    base.push([key, nz(c(r, COT.base + k * 3 + 1)), nz(c(r, COT.base + k * 3 + 2))]);
  }
  for (let k = 0; k < 6; k++) {
    const ty = nz(c(r, COT.req + k * 2)); if (!ty) continue;
    const key = ATTR.get(ty); if (!key) continue;
    if (key === "requiremenpai") continue; // web bỏ giới hạn môn phái (anh 04/11)
    req.push([key, nz(c(r, COT.req + k * 2 + 1))]);
  }
  // dòng thuộc tính: chỉ số trong magicattrib_ge.txt (số dòng dữ liệu, 1-based): [loại, tham số 1 min/max, tham số 3 (mã chiêu nếu có)]
  const dm = [];
  for (let k = 0; k < 6; k++) {
    const ix = nz(c(r, COT.magic + k)); if (!ix) continue;
    const m = mg.rows[ix - 1]; if (!m) continue;
    const key = ATTR_GE.get(nz(c(m, 4))) || ATTR.get(nz(c(m, 4))); if (!key) continue;
    const lo = nz(c(m, 5)), hi = nz(c(m, 6)), p3 = nz(c(m, 9));
    dm.push(p3 ? [key, lo, hi, p3] : [key, lo, hi]);
  }
  const sprP = String(c(r, COT.spr)).replace(/\\/g, "/").replace(/^\/?spr\//i, "").replace(/\.spr$/i, ".png");
  let icoOk = fs.existsSync(path.join(iconDir, sprP)), icoDung = sprP;
  if (!icoOk) { // sprite không có trong client (vd bangle32): lấy icon cùng thư mục số gần nhất
    const dir = path.dirname(sprP), ten = path.basename(sprP), so = (/(\d+)/.exec(ten) || [])[1];
    let ls = []; try { ls = fs.readdirSync(path.join(iconDir, dir)).filter((x) => x.endsWith(".png")); } catch {}
    const gan = ls.map((x) => [Math.abs(Number((/(\d+)/.exec(x) || [0, 0])[1]) - Number(so || 0)), x]).sort((a, b) => a[0] - b[0])[0];
    if (gan) { icoOk = true; icoDung = dir + "/" + gan[1]; }
  }
  const g = NHOM[t] || null;
  const objId = nz(c(r, COT.obj));
  const lookOk = g && dsLook[g] && dsLook[g].has(objId);
  const bv = (k) => (base.find((b) => b[0] === k) || [0, 0, 0]);
  const dmgMin = bv("weapondamagemin_v")[1], dmgMax = bv("weapondamagemax_v")[1];
  const lay = (k) => (req.find((x) => x[0] === k) || [0, 0])[1];
  const mon = {
    n: tcvn(c(r, COT.ten)), t, p: (genre === 0 && detail === 0) || genre === 1 ? nz(c(r, COT.hat)) : 0,
    gr: "Hoàng Kim", tier, bo: tenPhai || undefined, sv: 7, lv: lay("requirelevel") || 1, s: -1, f: -1, x: -1,
    g: lookOk ? g : null, id: lookOk ? objId : null, ic: icoOk ? icoDung : null, spr: icoOk ? undefined : String(c(r, COT.spr)),
    c: [nz(c(r, COT.w)) || 1, nz(c(r, COT.h)) || 1], ln: LOAI[t] || "Trang bị", vang: 1,
    intro: tcvn(c(r, COT.mota)).replace(/<color[^>]*>/g, "").replace(/<enter>/g, " ").trim(),
    gia: nz(c(r, COT.gia)),
    base: base.map((b) => [b[0], b[2] || b[1]]), req, // thuộc tính cơ bản = giá trị lớn (PC ghi min = max)
    def: bv("armordefense_v")[2] || 0, arPct: bv("attackratingenhance_p")[2] || 0,
    dmg: dmgMax ? [dmgMin, dmgMax] : null, str: lay("requirestr"), dex: lay("requiredex"), dm,
  };
  if (!mon.dmg) delete mon.dmg;
  if (!mon.def) delete mon.def;
  if (!mon.arPct) delete mon.arPct;
  return mon;
}

// ---- bảng phái / nhánh / món (npcphangiai.lua) ----
const src = docPc("\\script\\global\\npcphangiai.lua", "latin1");
const doiKhoi = (ten, mo = "{", dong = "}") => {
  const i = src.indexOf(ten + " = {"); if (i < 0) throw new Error("thiếu " + ten);
  let d = 0, j = src.indexOf(mo, i);
  for (let k = j; k < src.length; k++) { if (src[k] === mo) d++; else if (src[k] === dong) { d--; if (d === 0) return src.slice(j, k + 1); } }
  throw new Error("không đóng " + ten);
};
const chuoi = (txt) => [...txt.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => lua(m[1]).replace(/^\d+\.\s*/, ""));
const tenPhai = chuoi(doiKhoi("tbTenPhai"));
const tenHKMP = chuoi(doiKhoi("tbTenHKMP"));
const nhanhTxt = doiKhoi("tbTenNhanh");
const tenNhanh = [];
for (const m of nhanhTxt.matchAll(/\[(\d+)\]\s*=\s*\{([^}]*)\}/g)) tenNhanh[+m[1]] = chuoi(m[2]);
const parseMon = (txt) => [...txt.matchAll(/\{"((?:[^"\\]|\\.)*)",\s*(\d+)\}/g)].map((m) => ({ id: +m[2] }));

// tbHKMP: [n] = { {ten, id}, ... }
const hkmpTxt = doiKhoi("tbHKMP");
const hkmp = [];
for (const m of hkmpTxt.matchAll(/\[(\d+)\]\s*=\s*\{([\s\S]*?)\n\t\},?/g)) hkmp[+m[1] - 1] = { ten: tenHKMP[+m[1] - 1], mon: parseMon(m[2]) };
// tbVoDanh: [phái] = { [nhánh] = { {ten, id} … } }
const vdTxt = doiKhoi("tbVoDanh");
const vodanh = [];
{
  const re = /\[(\d+)\]\s*=\s*\{|\{"((?:[^"\\]|\\.)*)",\s*(\d+)\}|\}/g;
  let d = 0, p = -1, nh = -1, m;
  while ((m = re.exec(vdTxt))) {
    if (m[1]) { d++; if (d === 1) { p = +m[1] - 1; vodanh[p] = { ten: tenPhai[p], nhanh: [] }; } else if (d === 2) { nh = +m[1] - 1; vodanh[p].nhanh[nh] = { ten: tenNhanh[p + 1][nh], mon: [] }; } }
    else if (m[2] !== undefined) vodanh[p].nhanh[nh].mon.push({ id: +m[3] });
    else d--;
  }
}

// ---- hằng số ----
const vs = docPc("\\script\\global\\npcvosong.lua", "latin1");
const hang = (s, ten) => Number((new RegExp(ten + "\\s*=\\s*(\\d+)").exec(s) || [])[1]);
const VD = { min: hang(vs, "ID_VODANH_MIN"), max: hang(vs, "ID_VODANH_MAX") };
const CK = { min: hang(vs, "ID_CANKHON_MIN"), max: hang(vs, "ID_CANKHON_MAX") };
const OFFSET = hang(vs, "OFFSET_ID");
const COST_CK = hang(vs, "COST_UP_CANKHON"), COST_VS = hang(vs, "COST_UP_VOSONG");
const VS = { min: CK.max + 1, max: CK.max + OFFSET };

// ---- sinh ----
const items = {};
const ghi = (id, tier, bo) => { const m = lamMon(id, tier, bo); if (m) items["hk:" + id] = m; return !!m; };
let thieu = 0;
hkmp.forEach((s) => s.mon.forEach((x) => { if (!ghi(x.id, 0, s.ten)) thieu++; }));
for (let id = VD.min; id <= VD.max; id++) if (!ghi(id, 1)) thieu++;
for (let id = CK.min; id <= CK.max; id++) if (!ghi(id, 2)) thieu++;
for (let id = VS.min; id <= VS.max; id++) if (!ghi(id, 3)) thieu++;
// Vô Danh (trang sức, Sứ Giả Vinh Dự — npcvodanh.lua): mua_chihoan … mua_yeutruy
const vdl = docPc("\\script\\global\\npcvodanh.lua", "latin1");
const trangSuc = [...vdl.matchAll(/mua_trangbi\((\d+),\s*(\d+),\s*"((?:[^"\\]|\\.)*)"\)/g)].map((m) => ({ id: +m[1], diem: +m[2], ten: lua(m[3]) }));
for (const x of trangSuc) if (!ghi(x.id, 1)) thieu++;
// Thợ Kim Hoàng (thorensieunhan.lua): cả chuỗi trang sức 5443..5546 (Vô Danh cấp 0..10 / Càn Khôn cấp 0..10 / Vô Song) — 5 loại
const TS_LOAI = [
  { loai: "chihoan", ten: "Chỉ Hoàn", vd: 5443, ck: 0, vs: 0 }, { loai: "gioichi", ten: "Giới Chỉ", vd: 5454, ck: 5465, vs: 5476 },
  { loai: "hanglien", ten: "Hạng Liên", vd: 5478, ck: 5489, vs: 5500 }, { loai: "ngocboi", ten: "Ngọc Bội", vd: 5501, ck: 5512, vs: 5523 },
  { loai: "yeutruy", ten: "Yêu Trụy", vd: 5524, ck: 5535, vs: 5546 },
];
for (const t of TS_LOAI) {
  for (let i = 0; i <= 10; i++) { ghi(t.vd + i, 1); if (t.ck) ghi(t.ck + i, 2); }
  if (t.vs) ghi(t.vs, 3);
}
const diemKT = Number((/nCost\s*=\s*(\d+)/.exec(vdl) || [])[1]) || 1500;
const bangBo = {};
for (const [k, m] of Object.entries(items)) {
  if (m.tier === 0 && m.bo) (bangBo[m.bo] = bangBo[m.bo] || []).push(k);
}

// Shop Tiền Đồng của server1: lấy ID bộ và đơn giá từ chính Lua.
const shopLua = docPc("script/global/nobitaxd/npc/npc_trangbi_dong.lua", "latin1");
const shopCfg = docPc("script/global/nobitaxd/config/cfg_server.lua", "latin1");
const shopDong = {
  bat: /^\s*CFG_NpcBanTrangBiDong\s*=\s*1\b/m.test(shopCfg),
  bo: [...shopLua.matchAll(/buy_set_by_coin\(\{([\d,\s]+)\},\s*(PRICE_\w+),\s*"([^"]+)"\)/g)].map((m) => {
    const gia = hang(shopLua, m[2]);
    const mon = m[1].split(",").map((x) => Number(x.trim()));
    if (!(gia > 0) || mon.some((id) => !ghi(id, -1))) throw new Error("Shop Tiền Đồng: thiếu giá hoặc món " + m[3]);
    return { ten: m[3], gia, mon };
  }),
};
if (shopDong.bo.length !== 5) throw new Error("Shop Tiền Đồng: cần đủ 5 bộ theo server1");

const cfg = {
  shopDong,
  vat_k: {
    manhHK: "ms:9101", ktThach: "ms:9102", lienHoa: "ms:9103", nhatThach: "ms:9104", banCo: "ms:9105", loa: "ms:9107", ht10: "ms:9119",
  },
  khoang: { vodanh: VD, cankhon: CK, vosong: VS, offset: OFFSET },
  chiPhi: {
    cheHKMP: { manh: 10, ht10: 5 },
    nangVoDanh: { manh: 50, ktThach: 100 },
    nangCanKhon: { tien: COST_CK, lienHoa: 3, nhatThach: 1 },
    nangVoSong: { tien: COST_VS, banCo: 1 },
  },
  vinhDu: { ktThach: { n: 50, diem: diemKT }, trangSuc },
  hkmp: hkmp.map((s) => ({ ten: s.ten, mon: s.mon.map((x) => x.id) })),
  vodanh: vodanh.map((p) => ({ ten: p.ten, nhanh: p.nhanh.map((n) => ({ ten: n.ten, mon: n.mon.map((x) => x.id) })) })),
};
const vat = {
  "ms:9101": { n: "Mảnh Trang Bị Hoàng Kim", intro: "Mảnh vỡ của trang bị Hoàng Kim. Dùng ở Thợ Rèn Truyền Thuyết (Tương Dương).", ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 },
  "ms:9102": { n: "Vô Danh Ký Thạch", intro: "Đá ký thác của trang bị Vô Danh. Đổi bằng điểm Vinh Dự ở Thương Nhân Vô Danh.", ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 },
  "ms:9103": { n: "Càn Khôn Liên Hoa", intro: "Nguyên liệu nâng Vô Danh lên Càn Khôn (cần 3).", ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 },
  "ms:9104": { n: "Càn Khôn Nhất Thạch", intro: "Nguyên liệu nâng Vô Danh lên Càn Khôn (cần 1).", ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 },
  "ms:9105": { n: "Bàn Cổ Thạch", intro: "Nguyên liệu nâng Càn Khôn lên Vô Song (cần 1).", ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 },
  "ms:9107": { n: "Loa Truyền Tin", intro: "Đổi 1:1 lấy Vô Danh Ký Thạch ở Thương Nhân Vô Danh.", ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 },
};
for (let l = 1; l <= 10; l++) vat["ms:" + (9110 + l - 1)] = { n: `Huyền Tinh Khoáng Thạch cấp ${l}`, intro: `Khoáng thạch Huyền Tinh cấp ${l} (ghép 2 viên cùng cấp lên cấp ${Math.min(l + 1, 10)} ở Thợ Rèn Huyền Tinh).`, ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 };

// ---- Cụm 2: Tẩy luyện đồ xanh (npc_tho_luyen_doxanh.lua + vt_green_refine_config.lua) — 6 loại Đá Giữ Dòng ----
// PC: tbSlotStones (item 6/1/149..154). Đá "Hiện" (dòng lẻ 1,3,5) không có hệ; đá "Ân" (dòng chẵn 2,4,6) PHẢI cùng Ngũ Hành với trang bị
// -> bản web tách mỗi đá Ân thành 5 vật phẩm theo hệ (máy chủ không cần ghi hệ lên từng viên).
const HE_TEN = ["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"];
const DA = [
  { slot: 1, an: 0, ten: "Huyền Thiết Nguyên Khoáng", nhan: "Hiện 1" }, { slot: 2, an: 1, ten: "Khổng Tước Nguyên Thạch", nhan: "Ân 1" },
  { slot: 3, an: 0, ten: "Mật Ngân Nguyên Khoáng", nhan: "Hiện 2" }, { slot: 4, an: 1, ten: "Phù Dung Nguyên Thạch", nhan: "Ân 2" },
  { slot: 5, an: 0, ten: "Chu Sa Nguyên Khoáng", nhan: "Hiện 3" }, { slot: 6, an: 1, ten: "Chung Nhũ Nguyên Thạch", nhan: "Ân 3" },
];
const daKey = (slot, he) => (slot % 2 === 1 ? "ms:" + (9120 + (slot - 1) / 2) : "ms:" + (9130 + (slot / 2 - 1) * 5 + he));
for (const d of DA) {
  if (!d.an) vat[daKey(d.slot)] = { n: d.ten, intro: `Đá Giữ Dòng (${d.nhan}): giữ nguyên dòng thuộc tính số ${d.slot} khi tẩy luyện đồ xanh ở Thợ Luyện Đồ Xanh.`, ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 };
  else for (let h = 0; h < 5; h++) vat[daKey(d.slot, h)] = { n: `${d.ten} (${HE_TEN[h]})`, intro: `Đá Giữ Dòng (${d.nhan}, hệ ${HE_TEN[h]}): giữ nguyên dòng thuộc tính số ${d.slot} của trang bị CÙNG hệ ${HE_TEN[h]} khi tẩy luyện đồ xanh.`, ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 };
}
vat["ms:9106"] = { n: "Thiên Kỳ Thảo", intro: "Nguyên liệu nâng cấp trang sức Vô Danh ở Thợ Kim Hoàng (Tương Dương).", ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 };
vat["ms:9108"] = { n: "Hoàng Phượng Nhất Ngọc", intro: "Nguyên liệu nâng cấp trang sức Vô Danh ở Thợ Kim Hoàng (Tương Dương).", ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 };
// ---- Cụm 4: sự kiện tháng 11 (sukien_nam/thang11/npc_thang11.lua; PC 6/1/5154..5160) — vật phẩm mới của web, backend/src/sukien-nam.js ----
const SK11 = [
  ["ms:9201", "Hoàng Linh Chi", "Dược liệu sự kiện tháng 11. Mua ở Tửu Dược Sư (Tương Dương), dùng nấu Tiên Linh Tửu."],
  ["ms:9202", "Hổ Cốt", "Dược liệu sự kiện tháng 11. Mua ở Tửu Dược Sư (Tương Dương), dùng nấu Hổ Cốt Tửu."],
  ["ms:9203", "Linh Chi Thảo", "Thảo dược sự kiện tháng 11: quái thường rơi trong tháng. Dùng nấu rượu ở Tửu Dược Sư."],
  ["ms:9204", "Nhân Sâm Nghìn Năm", "Thảo dược sự kiện tháng 11: quái thường rơi trong tháng. Dùng nấu rượu ở Tửu Dược Sư."],
  ["ms:9205", "Chỉ Huyết Thảo", "Thảo dược sự kiện tháng 11: quái thường rơi trong tháng. Dùng nấu rượu ở Tửu Dược Sư."],
  ["ms:9206", "Tiên Linh Tửu", "Rượu quý nấu ở Tửu Dược Sư dịp Tôn vinh nhà giáo (tháng 11)."],
  ["ms:9207", "Hổ Cốt Tửu", "Rượu quý nấu ở Tửu Dược Sư dịp Tôn vinh nhà giáo (tháng 11)."],
];
for (const [k, n, intro] of SK11) vat[k] = { n, intro, ic: "item/magic/icon_item_baozhu.png", c: [1, 1], gia: 0, stack: 999 };
// bước nâng trang sức: cấp N -> N+1 cần [nl1, nl2] (Vô Danh: Thiên Kỳ Thảo + Hoàng Phượng Nhất Ngọc; Càn Khôn: Càn Khôn Liên Hoa + Càn Khôn Nhất Thạch)
cfg.trangSuc = {
  loai: TS_LOAI,
  buoc: [[1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [5, 4], [5, 5]],
  nl: { vd: ["ms:9106", "ms:9108"], ck: ["ms:9103", "ms:9104"] },
  vs: { lienHoa: 10, nhatThach: 5, banCo: 1 },
  phanTach: {
    cam: ["Thiên Hoàng", "Kim Phong"],
    muoi: ["Mộng Long", "Phục Ma", "Tứ Không", "Hám Thiên", "Kế Nghiệp", "Ngự Long", "Vô Gian", "Vô Ma", "Vô Yểm", "Tề Hoàng", "Bích Hải", "U Lung", "Minh ảo", "Băng Hàn", "Thiên Quang", "Sâm Hoang", "Đồng Cừu", "Địch Khái", "Ma Sát", "Ma Thổ", "Lăng Nhạc", "Cập Phong", "Sương Tinh", "Lôi Khung", "Thanh Câu", "Vạn Lộc", "Thương Lang", "Huyền Viên", "Vô Danh", "Càn Khôn", "Vô Song", "Vô Trần", "Địa Phách", "Vụ ảo", "Ma Hoàng", "Chú Phược", "Chú Phọc", "Chú Phước"],
    manh: "ms:9101",
  },
};
cfg.tayLuyen = {
  toiDaKhoa: 3,
  chiPhi: { "0": 5, "1": 10, "2": 20, "3": 40, "4": 60, "5": 80, macDinh: 100 },   // Tiền Đồng (hero.xu) theo số lần đã tẩy
  ht0: "ms:9110",                                      // Huyền Tinh cấp 1; cấp L = ms:(9109+L), cần cấp >= cấp trang bị
  da: DA.map((d) => ({ slot: d.slot, an: d.an, ten: d.ten, k: d.an ? [0, 1, 2, 3, 4].map((h) => daKey(d.slot, h)) : [daKey(d.slot)] })),
  thuyTinh: { "qk:238": 10, "qk:239": 10, "qk:240": 10 },   // Lam / Tử / Lục Thủy Tinh: +10% mỗi viên (tối đa 1)
  phucDuyen: { "ms:122": 5, "ms:123": 10, "ms:124": 15 },   // Phúc Duyên Lộ Tiểu / Trung / Đại
  maySoLonNhat: 50,
  vip: [
    { tu: 1, cong: 0, bacBaoDam: 0, dongBaoDam: 0, ten: "Bình thường" }, { tu: 3, cong: 10, bacBaoDam: 0, dongBaoDam: 0, ten: "Tích lũy I" },
    { tu: 5, cong: 15, bacBaoDam: 7, dongBaoDam: 1, ten: "Tích lũy II" }, { tu: 6, cong: 25, bacBaoDam: 8, dongBaoDam: 1, ten: "Tích lũy III" },
    { tu: 10, cong: 35, bacBaoDam: 10, dongBaoDam: 1, ten: "Cao cấp" }, { tu: 15, cong: 45, bacBaoDam: 9, dongBaoDam: 2, ten: "Cực phẩm" },
    { tu: 20, cong: 60, bacBaoDam: 10, dongBaoDam: 2, ten: "Đại cực phẩm" },
  ],
  khiVanToiDa: 100, khiVanMoiLan: 1,
};

// vật phẩm MỚI của web đã có từ đợt NPC Tương Dương (backend/src/npc-hang.json) nhưng client chưa biết tên / icon -> khai ở đây
const ICON_THUOC = "item/medecine/obj-potion15.png";
const MON_MOI = { 9001: "Thảo Dược", 9002: "Sát Thủ Giản", 9003: "Bao Gạo", 9004: "Nước tinh khiết", 9005: "Men rượu", 9006: "Bầu Rượu", 9007: "Vân Niên Tinh Thảo", 9008: "Cà rốt tiên" };
for (const [id, n] of Object.entries(MON_MOI)) vat["ms:" + id] = { n, intro: "Vật phẩm của hệ NPC Tương Dương (bản web).", ic: ICON_THUOC, c: [1, 1], gia: 0, stack: 999 };

const soLuong = Object.keys(items).length;
const thieuIcon = Object.values(items).filter((m) => !m.ic).length;
const khongLook = Object.values(items).filter((m) => ["weapon", "armor", "helm"].includes(NHOM[m.t]) && !m.g).length;
console.log(`[do-vang] món ${soLuong} (HKMP ${Object.values(items).filter((m) => m.tier === 0).length}, bậc1 ${Object.values(items).filter((m) => m.tier === 1).length}, bậc2 ${Object.values(items).filter((m) => m.tier === 2).length}, bậc3 ${Object.values(items).filter((m) => m.tier === 3).length}); thiếu dòng ${thieu}; thiếu icon ${thieuIcon}; không có kiểu dáng ${khongLook}`);
console.log(`  khoảng Vô Danh ${VD.min}-${VD.max}, Càn Khôn ${CK.min}-${CK.max}, Vô Song ${VS.min}-${VS.max}; phí Càn Khôn ${COST_CK}, Vô Song ${COST_VS}; trang sức ${trangSuc.map((x) => x.id).join(",")}`);
console.log(`  bộ HKMP ${hkmp.length}, phái Vô Danh ${vodanh.length} (nhánh ${vodanh.reduce((a, p) => a + p.nhanh.length, 0)}, món ${vodanh.reduce((a, p) => a + p.nhanh.reduce((b, n) => b + n.mon.length, 0), 0)})`);

if (CO.sinh) {
  const client = { format: "vl-do-vang", version: 1, built: new Date().toISOString(), items: Object.fromEntries(Object.entries(items).map(([k, m]) => { const { dm, ...r } = m; return [k, { ...r, dm }]; })), vat };
  fs.writeFileSync(path.join(WEB, "assets/data/do-vang.json"), JSON.stringify(client));
  const ten = Object.fromEntries(Object.entries(items).map(([k, m]) => [k, { n: m.n, tier: m.tier, t: m.t, dm: m.dm }]));
  fs.writeFileSync(path.join(WEB, "backend/src/do-vang.json"), JSON.stringify({ ...cfg, items: ten, vat: Object.fromEntries(Object.entries(vat).map(([k, v]) => [k, { n: v.n, stack: v.stack }])) }));
  // kích thước ô túi (backend/src/o-vat-pham.json) của món vàng — máy chủ cần để xếp lưới
  const fo = path.join(WEB, "backend/src/o-vat-pham.json");
  const ovp = JSON.parse(fs.readFileSync(fo, "utf8"));
  for (const [k, m] of Object.entries(items)) ovp[k] = m.c;
  fs.writeFileSync(fo, JSON.stringify(Object.fromEntries(Object.entries(ovp).sort((a, b) => (a[0] < b[0] ? -1 : 1)))));
  console.log("[do-vang] đã ghi assets/data/do-vang.json + backend/src/do-vang.json + ô túi trong backend/src/o-vat-pham.json");
}
