// VỀ THÀNH TỰ ĐỘNG + mua bán đặc biệt (11/2026): thanh / catDo / phu / sua / muaKtc / muaPd.
// Client (Trợ Thủ treo máy) gọi qua POST /api/do; trước đây máy chủ trả 400 "act chưa hỗ trợ" nên treo máy hết thuốc không mua được.
// Mọi số tiền/giá do máy chủ tra bảng; client chỉ báo "muốn mua món k × n" và "giữ món u".
import KTC from "./ktc-gia.json";
import { nhanMon } from "./tui.js";
import { dat } from "./luoi.js";
import { coTheBan } from "./vat-dung.js";

const NHOM_TRANG_BI = new Set(["meleeweapon", "rangeweapon", "armor", "helm", "ring", "amulet", "boot", "belt", "cuff", "pendant", "horse"]);
export const laTrangBi = (k) => NHOM_TRANG_BI.has(String(k || "").split(":")[0]);
const u32 = (v) => Number(v) | 0;
const bot1 = (bag, b) => { b.n = (Number(b.n) || 0) - 1; if (b.n <= 0) bag.splice(bag.indexOf(b), 1); };

export const THANH_ACTS = new Set(["thanh", "catDo", "phu", "sua", "muaKtc", "muaPd"]);

export async function xuLyThanh(c) {
  const { act, hero, bag, body, gia } = c;
  if (act === "phu") {                                              // Thổ Địa Phù: trừ 1 tấm (client tự chuyển bản đồ)
    const b = bag.find((x) => x && u32(x.u) === u32(body.u) && (Number(x.n) || 0) > 0);
    if (!b || !String(b.k).startsWith("townportal:")) return { loi: "Không có Thổ Địa Phù trong túi" };
    bot1(bag, b);
    return { msg: "Đã dùng Thổ Địa Phù" };
  }
  if (act === "sua") {
    // Máy chủ chưa ghi độ bền hao mòn của trang bị (không có trường `ben` nào do máy chủ đặt) nên không có gì để sửa;
    // có `ben` < tối đa thì mới tính tiền. Công thức sửa của PC nằm trong engine nhị phân (không có bảng) — xem doc 10 §A.
    const it = body.slot != null ? (hero.equip || {})[String(body.slot)] : bag.find((x) => x && u32(x.u) === u32(body.u));
    if (!it) return { loi: "Không tìm thấy trang bị" };
    if (!(Number(it.ben) < Number(it.benMax || Infinity))) return { loi: "Trang bị chưa hao mòn, không cần sửa" };
    return { loi: "Chưa mở dịch vụ sửa đồ" };
  }
  if (act === "muaKtc" || act === "muaPd") {
    const k = String(body.k || "").slice(0, 40), n = Number(body.n);
    if (!Number.isInteger(n) || n < 1 || n > 99) return { loi: "Số lượng không hợp lệ (1–99)" };
    const g = (act === "muaKtc" ? KTC.xu : KTC.pd)[k];
    if (!g) return { loi: "Cửa hàng không bán món này" };
    if (!coTheBan(k)) return { loi: "Vật phẩm này tạm ngừng bán — máy chủ chưa hỗ trợ cách sử dụng" };   // K1
    const tong = g * n;
    if (act === "muaKtc") {
      if ((Number(hero.xu) || 0) < tong) return { loi: `Không đủ Xu (cần ${tong})` };
      hero.xu = (Number(hero.xu) || 0) - tong;
    } else {
      hero.pd = hero.pd && typeof hero.pd === "object" ? hero.pd : {};
      if ((Number(hero.pd.diem) || 0) < tong) return { loi: `Không đủ điểm phúc duyên (cần ${tong})` };
      hero.pd.diem = (Number(hero.pd.diem) || 0) - tong;
    }
    if(!nhanMon(hero,{k,n}))return {loi:'Hành trang không đủ chỗ nhận vật phẩm'};
    return { msg: `Mua ${n} × ${k} — ${tong} ${act === "muaKtc" ? "Xu" : "điểm phúc duyên"}` };
  }
  if (act === "thanh") {
    if (!c.gan()) return { loi: "Phải đứng gần cửa hàng" };
    let ban = 0, tien = 0, mua = 0;
    const coGiu = Array.isArray(body.giu), giu = new Set(coGiu ? body.giu.map(Number) : []), loc = Math.max(0, Math.min(4, u32(hero.locDo)));
    if (body.ban || coGiu) {
      for (const b of [...bag]) {
        if (!b || !laTrangBi(b.k) || b.het || b.dt) continue;
        const dong = (b.d || []).length;
        if (coGiu ? giu.has(u32(b.u)) : dong >= loc) continue;     // đồ có ≥ locDo dòng (hoặc nằm trong danh sách giữ) thì giữ
        const t = gia.ban(b.k) * Math.max(1, Number(b.n) || 1);
        hero.gold = (Number(hero.gold) || 0) + t; tien += t; ban++;
        bag.splice(bag.indexOf(b), 1);
      }
    }
    for (const m of (Array.isArray(body.mua) ? body.mua : []).slice(0, 8)) {
      const k = String(Array.isArray(m) ? m[0] : "").slice(0, 40), native=c.nativeBuy?.(k);
      const g = c.nativeBuy ? (native?.error?null:native.gia) : (c.hangBan(k) ? gia.mua(k) : null);
      if (g==null||!Number.isSafeInteger(g)||g<0) continue;
      const can = Math.max(0, Math.min(99, u32(m[1]))), duoc = g===0?can:Math.min(can, Math.floor((Number(hero.gold) || 0) / g));
      if (duoc < 1) continue;
      if(!nhanMon(hero,{...(native?.item||{k}),n:duoc}))continue;
      bag.length=0;bag.push(...hero.bag);hero.bag=bag;
      hero.gold = (Number(hero.gold) || 0) - g * duoc; mua += duoc;
    }
    return { msg: `Về thành: bán ${ban} món (${tien} lượng), mua ${mua} món`, them: { thanh: { ban, tien, mua } } };
  }
  if (act === "catDo") {                                            // cất đồ vào rương chính (Trợ Thủ về thành, đã chạy tới Rương chứa đồ)
    const ruong = Array.isArray(hero.ruong) ? hero.ruong : (hero.ruong = []), loc = Math.max(0, Math.min(4, u32(hero.locDo)));
    const ds = Array.isArray(body.ds) ? new Set(body.ds.map(Number)) : null;
    let n = 0;
    for (const b of [...bag]) {
      if (!b || !laTrangBi(b.k) || b.het || b.dt) continue;
      if (ds ? !ds.has(u32(b.u)) : !(loc > 0 && (b.d || []).length >= loc)) continue;
      bag.splice(bag.indexOf(b), 1); delete b.x; delete b.y;
      if (!dat(ruong, b)) { bag.push(b); break; }
      n++;
    }
    return { msg: n ? `Đã cất ${n} món vào rương` : "Không có món nào cần cất" };
  }
  return { loi: "act chưa hỗ trợ: " + act };
}
