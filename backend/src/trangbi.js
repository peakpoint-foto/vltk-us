// Quái thường/tinh anh: dòng nguồn + cấp/Particular native (roiTrangBiNguon).
// Thuộc tính thường dùng Gen_Equipment v4; các nhánh fallback vẫn còn riêng.
//
// Tỉ lệ lấy ĐÚNG bảng PC: backend/src/drops-tb.json (sinh bởi tools/chuan-hoa/roi.mjs --sinh) —
// mỗi lượt bốc 1 lần trong RandRange, số lượt = cột Treasure của quái, nên tỉ lệ mỗi con =
// 1-(1-tổng RandRate Genre 0/RandRange)^Treasure (bãi 90: 0,667%/lượt, 3 lượt → 1,99%/con).
//
// roiTrangBi/roiTrangBiTuBang là fallback cũ, vẫn dùng lechCap và bốc loại phụ.
// Nhánh quái thường/tinh anh có bảng nguồn dùng roiTrangBiNguon, đã giữ
// Particular/cấp món/thuộc tính native. Chỉ các hàm fallback cũ còn dùng
// GH.roi.trangBi.xanh/soDong và bộ bốc trọng số IX.rows của web.
import TB from "./drops-tb.json";
import IX from "./tb-index.json";
import { GH } from "./gioihan.js";
import { chonMonNguon } from "./drop-cap-do.js";
import { taoTrangBiNative, soDongNative } from "./trang-bi-native.js";

// Quái thường/tinh anh đã chọn dòng nguồn: giữ Particular, gieo cấp theo
// gGenRandomItem, sau đó Gen_Equipment v4 với hệ quái do server tra nguồn.
export function roiTrangBiNguon(zone, mobId, mobLvl, row, elite = false, luck = 0, authority) {
  const C = GH.roi.trangBi;
  if (!C.bat) return null;
  const random=authority?.random||Math.random,integer=n=>Math.floor(random()*n);
  if(authority&&(!Number.isInteger(authority.series)||authority.series<0||authority.series>4))throw Error('Hệ quái máy chủ không hợp lệ');
  const mon = chonMonNguon(zone, mobId, mobLvl, row, elite, integer);
  if (!mon) return null;
  // Explicit source series wins, then the server-held victim. Private legacy
  // kills still lack victim authority and keep their template fallback here;
  // their client k[4] must not be passed as an authoritative item variant.
  const se = mon.series >= 0 ? mon.series : authority?.series??mon.npcSeries;
  const series = Number.isInteger(se) && se >= 0 && se <= 4 ? se : integer(5);
  // gGenRandomItem: random(4)+3; slot index<=vé nhận cấp =>4,5,6,6ô.
  const count = soDongNative(integer);
  const levels = Array(count).fill(mon.grade), seed = integer(0x100000000);
  const item = taoTrangBiNative(mon.k, series, luck, levels, seed);
  return item ? { ...item, m: mobLvl } : null;
}

const PREFIX = ["meleeweapon", "rangeweapon", "armor", "ring", "amulet", "boot", "belt", "helm", "cuff", "pendant"];
const tongG0 = (tb) => tb.g0.reduce((a, x) => a + x[2], 0);

// tỉ lệ một con rơi trang bị (0 nếu bãi không có bảng Genre 0)
export function tiLeTrangBi(zone, mobId) {
  const tb = TB[String(zone)];
  if (!tb) return 0;
  const luot = tb.t?.[String(mobId)] ?? 1;
  return 1 - Math.pow(1 - tongG0(tb) / tb.R, luot);
}

// chọn 1 dòng Genre 0 theo trọng số RandRate
function chonDong(tb) {
  let r = Math.random() * tongG0(tb);
  for (const x of tb.g0) { if (r < x[2]) return x; r -= x[2]; }
  return tb.g0[tb.g0.length - 1];
}

// món cùng loại, tầng cấp gần cấp quái nhất
function chonMon(prefix, mobLvl, lechCap) {
  const ds = IX.mon[prefix];
  if (!ds || !ds.length) return null;
  const hop = ds.filter(([, lv]) => lv <= mobLvl + lechCap);
  if (!hop.length) return ds[0];
  const capCao = Math.max(...hop.map(([, lv]) => lv));
  const cung = hop.filter(([, lv]) => lv === capCao);
  return cung[Math.floor(Math.random() * cung.length)];
}

// gieo dòng xanh cho món loại `prefix`, cấp `lvMon`, hệ `he` (0–4)
export function gieoDong(prefix, lvMon, he, soDongCo) {
  const t = IX.t[prefix];
  const [toiThieu, toiDa] = GH.roi.trangBi.soDong;
  const soDong = Number.isInteger(soDongCo) && soDongCo > 0 ? soDongCo : toiThieu + Math.floor(Math.random() * (toiDa - toiThieu + 1));
  const dung = new Set();
  const ra = [];
  for (let i = 0; i < soDong; i++) {
    const pre = i % 2 === 0 ? 1 : 0;
    // mỗi thuộc tính chỉ giữ dòng có cấp gần cấp món nhất
    const the = new Map();
    for (const r of IX.rows) {
      const [k, p, se, lv, , , w] = r;
      if (!(w[t] > 0) || p !== pre || dung.has(k)) continue;
      if (!pre && se !== he) continue;
      const cu = the.get(k);
      if (!cu || Math.abs(lv - lvMon) < Math.abs(cu[3] - lvMon)) the.set(k, r);
    }
    if (!the.size) break;
    let tong = 0;
    for (const r of the.values()) tong += r[6][t];
    let x = Math.random() * tong, chon = null;
    for (const r of the.values()) { chon = r; x -= r[6][t]; if (x < 0) break; }
    const [, , , , mn, mx] = chon;
    const so = mx <= mn ? mn : mn + Math.floor(Math.random() * (mx - mn + 1));
    dung.add(chon[0]);
    ra.push([chon[0], so]);
  }
  return ra;
}

// gọi từ /api/nhip cho mỗi quái bị hạ: trả { k, d?, m } hoặc null
// loại món này có món nào ≤ cấp cho phép không (để không chọn phải loại rỗng ở cấp thấp)
function coMon(prefix, mobLvl) {
  const ds = IX.mon[prefix];
  return !!(ds && ds.length && ds.some(([, lv]) => lv <= mobLvl + GH.roi.trangBi.lechCap));
}

// Dùng chung cho quái thường và boss Sát thủ: chọn 1 món trang bị từ bảng { R, g0 } của PC.
// he = hệ (0–4) để gieo dòng xanh; null = ngẫu nhiên (như quái thường).
export function roiTrangBiTuBang(tb, mobLvl, he = null) {
  const C = GH.roi.trangBi;
  if (!C.bat || !tb || !Array.isArray(tb.g0) || !tb.g0.length) return null;
  // chỉ bốc trong các dòng có loại món thực sự tồn tại ở cấp này (tránh null oan ở cấp thấp)
  const hop = tb.g0.filter((x) => PREFIX[x[0]] && coMon(PREFIX[x[0]], mobLvl));
  const [detail] = chonDong(hop.length ? { ...tb, g0: hop } : tb);
  const prefix = PREFIX[detail];
  if (!prefix) return null;
  const mon = chonMon(prefix, mobLvl, C.lechCap);
  if (!mon) return null;
  const [id, lvMon] = mon;
  const ra = { k: prefix + ":" + id, m: mobLvl };
  if (Math.random() < C.xanh) {
    const d = gieoDong(prefix, lvMon, he == null ? Math.floor(Math.random() * 5) : he);
    if (d.length) ra.d = d;
  }
  return ra;
}

export function roiTrangBi(zone, mobId, mobLvl) {
  const C = GH.roi.trangBi;
  if (!C.bat) return null;
  if (Math.random() >= tiLeTrangBi(zone, mobId)) return null;
  return roiTrangBiTuBang(TB[String(zone)], mobLvl);
}

// Bảo rương đồ xanh (K1): 1 món xanh theo CẤP nhân vật, số dòng 3/4/5/6 = 70/22/7/1 % (luật game-moi, chủ dự án chốt 17/11/2026).
// rnd() ∈ [0,1). Trả { k, d, m } hoặc null (cấp quá thấp cho mọi loại món).
export function doXanhTheoCap(lvl, rnd = Math.random) {
  const cap = Math.max(1, Number(lvl) || 1);
  const loai = PREFIX.filter((p) => coMon(p, cap));
  if (!loai.length) return null;
  const prefix = loai[Math.floor(rnd() * loai.length)];
  const mon = chonMon(prefix, cap, GH.roi.trangBi.lechCap);
  if (!mon) return null;
  const x = rnd() * 100, soDong = x < 70 ? 3 : x < 92 ? 4 : x < 99 ? 5 : 6;
  const d = gieoDong(prefix, mon[1], Math.floor(rnd() * 5), soDong);
  return { k: prefix + ":" + mon[0], d, m: cap };
}
