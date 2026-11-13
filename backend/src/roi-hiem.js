// M7 — Thông báo toàn server khi rơi/nhặt đồ hiếm (backend/src/roi-hiem.json).
// Máy chủ TỰ phát khi cấp món (không tin client); tối đa 1 tin / 10 giây toàn server, gộp số món khi dồn.
// Mốc giờ giữ trong bộ nhớ isolate (nhanh, đúng trong 1 isolate) + ghi D1 để isolate mới đọc lại.
import HIEM from "./roi-hiem.json";
import { docCauHinh, datCauHinh } from "./cauhinh.js";
import { lamMoiThongBao } from "./thongbao.js";
import ITEM_DB from "./item-catalog.json";
import TEN_MAP from "./ten-ban-do.json";

const MS = new Set(HIEM.ms || []), QK = new Set(HIEM.qk || []);
const KHOA = "roi_hiem";
const CACH_MS = 10000, CHO_TOI_DA = 20;

let lucCuoi = 0, cho = [], daDoc = false;

export const laHiem = (khoa) => MS.has(String(khoa)) || QK.has(String(khoa));
// (chỉ dùng cho test) đặt lại mốc giờ trong bộ nhớ isolate
export const __datMoc = (luc, dsCho) => { lucCuoi = luc | 0; cho = Array.isArray(dsCho) ? dsCho.slice(-CHO_TOI_DA) : []; daDoc = true; };

const tenMon = (khoa) => {
  const [loai, id] = String(khoa).split(":");
  if (loai === "ms") return ITEM_DB[id] || ("món " + id);
  return "vật phẩm " + id;
};

// Gọi SAU khi đã cấp món cho nhân vật. `ds` = mảng khoá món vừa cấp trong nhịp này.
export async function phatRoiHiem(env, hero, tenMap, ds) {
  const thatSu = (ds || []).filter(laHiem);          // chỉ món trong danh sách mới phát (không tin nơi gọi)
  if (!thatSu.length) return false;

  const now = Date.now();
  if (!daDoc) {                                      // isolate mới: đọc mốc từ D1 một lần
    daDoc = true;
    const cu = await docCauHinh(env, KHOA).catch(() => null);
    if (cu && typeof cu === "object") { lucCuoi = cu.luc | 0; cho = Array.isArray(cu.cho) ? cu.cho.slice(-CHO_TOI_DA) : []; }
  }
  if (now - lucCuoi < CACH_MS) {                     // dồn lại, phát sau
    cho = [...cho, ...thatSu].slice(-CHO_TOI_DA);
    await datCauHinh(env, KHOA, { luc: lucCuoi, cho }).catch(() => {});
    return false;
  }

  const dem = new Map();
  for (const k of [...cho, ...thatSu]) dem.set(k, (dem.get(k) || 0) + 1);
  const mo = [...dem].slice(0, 3).map(([k, n]) => tenMon(k) + (n > 1 ? ` ×${n}` : ""));
  const them = dem.size > 3 ? ` và ${dem.size - 3} món khác` : "";
  const chu = `${hero.name || "Một cao thủ"} vừa nhặt được ${mo.join(", ")}${them} tại ${TEN_MAP[String(tenMap)] || "bãi " + tenMap}`;

  await env.DB.prepare("INSERT INTO thong_bao (chu, boi, luc) VALUES (?, ?, datetime('now'))")
    .bind(chu.slice(0, 300), "rơi đồ hiếm").run().catch(() => {});
  lamMoiThongBao();
  lucCuoi = now; cho = [];
  await datCauHinh(env, KHOA, { luc: now, cho: [] }).catch(() => {});
  return true;
}
