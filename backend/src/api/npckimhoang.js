// /api/npc-kim-hoang — Thợ Kim Hoàng (tpl 714, thorensieunhan.lua) + phân tách đồ Hoàng Kim (npctachdo.lua) — cụm 2, 12/11/2026.
//   nang     nâng 1 món trang sức lên 1 cấp: Vô Danh cấp N→N+1 = Thiên Kỳ Thảo + Hoàng Phượng Nhất Ngọc; Càn Khôn cấp N→N+1 = Càn Khôn Liên Hoa + Càn Khôn Nhất Thạch
//            (số lượng theo bảng buoc, PC đòi đặt ĐÚNG số lượng — bản web trừ đúng số cần thiết)
//   chetao   Càn Khôn Giới Chỉ = [Tinh Xảo] Vô Danh Chỉ Hoàn c10 + Giới Chỉ c10; Càn Khôn Hạng Liên/Ngọc Bội/Yêu Trụy = 2 món Vô Danh c10 cùng loại;
//            Vô Song = 1 Càn Khôn c10 + 10 Liên Hoa + 5 Nhất Thạch + 1 Bàn Cổ Thạch
//   phantach rã 1 món Hoàng Kim (hk:) lấy Mảnh Trang Bị Hoàng Kim hoặc Tiền Đồng: 10 nếu tên chứa tiền tố HKMP/Vô Danh/Càn Khôn/Vô Song…, 1 nếu đồ khác, cấm Thiên Hoàng / Kim Phong
// Bản web ghi chú: NPC rã đồ PC (npctachdo.lua) không có trong danh sách NPC Tương Dương nên gắn vào Thợ Kim Hoàng; Tiền Đồng = hero.xu.
import { SO_O, json, loi } from "../util.js";
import { nhanMon } from "../tui.js";
import { chayNT } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";
import { itemData } from "../item-data.js";
import { npcIntent, docBienLai, luuBienLai, trungBienLai } from "../npc-receipts.js";
import { coMon, truMon } from "./npchang.js";
import { capMonVang } from "./npcvang.js";
import V from "../do-vang.json";

const TS = V.trangSuc, BAN_DO = 78;
const tenMon = (k) => (V.items[k] && V.items[k].n) || (V.vat[k] && V.vat[k].n) || String(k);
const idCua = (k) => { const m = /^hk:(\d+)$/.exec(String(k || "")); return m ? Number(m[1]) : 0; };
const nf = (n) => Number(n || 0).toLocaleString("vi-VN");
const validUID = value => Number.isSafeInteger(Number(value)) && Number(value) > 0;

// id trang sức -> { loai, bac: "vd"|"ck"|"vs", cap: 0..10 }
export function thongTinTS(id) {
  for (const t of TS.loai) {
    if (id >= t.vd && id <= t.vd + 10) return { loai: t.loai, ten: t.ten, bac: "vd", cap: id - t.vd };
    if (t.ck && id >= t.ck && id <= t.ck + 10) return { loai: t.loai, ten: t.ten, bac: "ck", cap: id - t.ck };
    if (t.vs && id === t.vs) return { loai: t.loai, ten: t.ten, bac: "vs", cap: 0 };
  }
  return null;
}
export const idTS = (loai, bac, cap) => { const t = TS.loai.find((x) => x.loai === loai); return t ? (bac === "vd" ? t.vd + cap : bac === "ck" ? t.ck + cap : t.vs) : 0; };
export function thuongPhanTach(ten, id) {
  if (!(id >= 1 && id <= 10000) || (id >= 168 && id <= 185)) return -1;   // PC KiemTraGoldIDHopLe
  if (TS.phanTach.cam.some((p) => ten.includes(p))) return 0;
  return TS.phanTach.muoi.some((p) => ten.includes(p)) ? 10 : 1;
}

export async function npcKimHoang(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o ?? 0);
  if (!Number.isInteger(slot) || slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const raw = env.DB.raw;
  const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại giao dịch");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const luu = (...them) => chayNT(raw, [...activityWrite(raw, nd.id, slot, hero, row), ...them]);
  const z = Number((hero.srv && hero.srv.vt && hero.srv.vt.z) || (hero.viTri && hero.viTri.z) || 0) | 0;
  if (z !== BAN_DO) return loi(409, `Phải tới Tương Dương (bản đồ ${BAN_DO}) mới giao dịch được`, "sai-ban-do");

  const viec = String(body.viec || "ds");
  const bag = () => hero.bag || (hero.bag = []);
  const tra = (msg, extra = {}) => json({ ok: true, msg, nv: { bag: hero.bag, xu: hero.xu }, ...extra });
  const bak = JSON.stringify(hero.bag || []), bakXu = hero.xu;
  const hoan = () => { hero.bag = JSON.parse(bak); hero.xu = bakXu; };
  const trangSucTrongTui = () => bag().filter((b) => b && thongTinTS(idCua(b.k))).map((b) => ({ u: b.u, id: idCua(b.k), ten: tenMon(b.k), ...thongTinTS(idCua(b.k)) }));
  const nl = (bac) => TS.nl[bac];
  // Local UID may be reused by the output. Pin the selected input, including
  // attributes, so a retry cannot silently consume its replacement.
  const pin = items => {
    const key = `kim-hoang:${nd.id}:${slot}`, intent = JSON.stringify(items.map(item=>item?{u:item.u,n:item.n,data:itemData(item)}:null)), memo = c.requestMemo;
    if (memo?.has(key) && memo.get(key) !== intent) return false;
    memo?.set(key, intent);return true;
  };
  // Durable receipt keyed by the requested operation and the exact inputs it
  // selected. It travels in the character CAS batch, so a resend after a lost
  // response ends on the recorded outcome instead of debiting a second time.
  const khoaBienLai = (v, params, inputs) => ({ kind: "kim-hoang", uid: nd.id, slot, characterId: row.id, fingerprint: npcIntent(v, params, inputs) });
  const khoanCu = async (khoa) => {
    const cu = await docBienLai(raw, khoa);
    return cu === null ? null : loi(409, `Giao dịch này đã hoàn tất (${cu}) — không trừ thêm.`, "da-giao-dich");
  };
  const ghi = async (khoa, ket) => {
    try { await luu(...luuBienLai(raw, khoa, ket)); return true; }
    catch (e) { if (trungBienLai(e)) return false; throw e; }
  };
  const DA_GIAO_DICH = () => loi(409, "Giao dịch này đã hoàn tất — không trừ thêm.", "da-giao-dich");

  if (viec === "ds") {
    const dem = {};
    for (const k of [...TS.nl.vd, ...TS.nl.ck, V.vat_k.banCo]) dem[k] = coMon(hero, k);
    return json({
      ten: "Thợ Kim Hoàng", dem, ten_nl: Object.fromEntries(Object.keys(dem).map((k) => [k, tenMon(k)])),
      trangSuc: trangSucTrongTui(), buoc: TS.buoc, nl: TS.nl, vs: TS.vs, loai: TS.loai,
      hk: bag().filter((b) => b && idCua(b.k) && V.items[b.k]).map((b) => ({ u: b.u, id: idCua(b.k), ten: tenMon(b.k), thuong: thuongPhanTach(tenMon(b.k), idCua(b.k)) })),
    });
  }

  if (viec === "nang") {
    if (!validUID(body.u)) return loi(400, "Mã vật phẩm không hợp lệ");
    const u = Number(body.u);
    const b = bag().find((x) => x && Number(x.u) === u);
    if (!pin([b])) return loi(409, "Vật phẩm đã thay đổi — hãy mở lại giao dịch");
    const khoa = khoaBienLai("nang", { u }, [b]);
    const daRo = await khoanCu(khoa); if (daRo) return daRo;
    const tt = b ? thongTinTS(idCua(b.k)) : null;
    if (!tt || tt.bac === "vs") return loi(409, "Cần 1 trang sức Vô Danh hoặc Càn Khôn trong hành trang", "thieu-nguyen-lieu");
    if (tt.cap >= 10) return loi(409, `${tenMon(b.k)} đã đạt cấp tối đa, không nâng tiếp được.`);
    const [a, c2] = TS.buoc[tt.cap], [k1, k2] = nl(tt.bac);
    if (coMon(hero, k1) < a || (c2 > 0 && coMon(hero, k2) < c2)) {
      return loi(409, `Nâng ${tt.ten} từ cấp ${tt.cap} lên ${tt.cap + 1} cần ${a} ${tenMon(k1)}${c2 > 0 ? " + " + c2 + " " + tenMon(k2) : ""}`, "thieu-nguyen-lieu");
    }
    const dich = idTS(tt.loai, tt.bac, tt.cap + 1);
    bag().splice(bag().indexOf(b), 1);
    truMon(hero, k1, a); if (c2 > 0) truMon(hero, k2, c2);
    if (!capMonVang(hero, dich, new Set([u]))) { hoan(); return loi(409, "Hành trang đã đầy!", "het-o"); }
    const ket = `Nâng cấp thành công ${tenMon("hk:" + dich)}!`;
    if (!await ghi(khoa, ket)) return DA_GIAO_DICH();
    return tra(ket, { nhan: { k: "hk:" + dich, ten: tenMon("hk:" + dich), n: 1 } });
  }

  if (viec === "chetao") {
    const dich = String(body.dich || ""), loaiK = String(body.loai || "");   // dich: "ck" | "vs"
    const t = TS.loai.find((x) => x.loai === loaiK);
    if (!t || (dich !== "ck" && dich !== "vs") || (dich === "ck" && !t.ck) || (dich === "vs" && !t.vs)) return loi(400, "Công thức không có");
    if (!validUID(body.u1) || (dich === "ck" && !validUID(body.u2))) return loi(400, "Mã vật phẩm không hợp lệ");
    const lay = (u) => bag().find((x) => x && Number(x.u) === Number(u));
    if (dich === "ck") {
      // Càn Khôn Giới Chỉ: Chỉ Hoàn c10 + Giới Chỉ c10; còn lại: 2 món Vô Danh cùng loại c10
      const can = loaiK === "gioichi" ? [idTS("chihoan", "vd", 10), idTS("gioichi", "vd", 10)] : [idTS(loaiK, "vd", 10), idTS(loaiK, "vd", 10)];
      const m1 = lay(body.u1), m2 = lay(body.u2);
      if (!pin([m1,m2])) return loi(409, "Vật phẩm đã thay đổi — hãy mở lại giao dịch");
      const khoa = khoaBienLai("chetao", { dich, loai: loaiK, u1: body.u1, u2: body.u2 }, [m1, m2]);
      const daRo = await khoanCu(khoa); if (daRo) return daRo;
      if (!m1 || !m2 || m1 === m2) return loi(409, "Cần đặt đủ 2 món Vô Danh cấp 10", "thieu-nguyen-lieu");
      const co = [idCua(m1.k), idCua(m2.k)].sort(), muon = can.slice().sort();
      if (co[0] !== muon[0] || co[1] !== muon[1]) return loi(409, `Cần đúng ${can.map((i) => tenMon("hk:" + i)).join(" + ")}`, "thieu-nguyen-lieu");
      bag().splice(bag().indexOf(m1), 1); bag().splice(bag().indexOf(m2), 1);
      const id = idTS(loaiK, "ck", 0);
      if (!capMonVang(hero, id, new Set([m1.u, m2.u]))) { hoan(); return loi(409, "Hành trang đã đầy!", "het-o"); }
      const ket = `Chế tạo ${tenMon("hk:" + id)} thành công!`;
      if (!await ghi(khoa, ket)) return DA_GIAO_DICH();
      return tra(ket, { nhan: { k: "hk:" + id, ten: tenMon("hk:" + id), n: 1 } });
    }
    const m1 = lay(body.u1);
    if (!pin([m1])) return loi(409, "Vật phẩm đã thay đổi — hãy mở lại giao dịch");
    const khoa = khoaBienLai("chetao", { dich, loai: loaiK, u1: body.u1 }, [m1]);
    const daRo = await khoanCu(khoa); if (daRo) return daRo;
    if (!m1 || idCua(m1.k) !== idTS(loaiK, "ck", 10)) return loi(409, `Cần 1 ${tenMon("hk:" + idTS(loaiK, "ck", 10))}`, "thieu-nguyen-lieu");
    const [lh, nt] = TS.nl.ck, bc = V.vat_k.banCo, vs = TS.vs;
    if (coMon(hero, lh) < vs.lienHoa || coMon(hero, nt) < vs.nhatThach || coMon(hero, bc) < vs.banCo) {
      return loi(409, `Cần ${vs.lienHoa} ${tenMon(lh)}, ${vs.nhatThach} ${tenMon(nt)}, ${vs.banCo} ${tenMon(bc)}`, "thieu-nguyen-lieu");
    }
    bag().splice(bag().indexOf(m1), 1);
    truMon(hero, lh, vs.lienHoa); truMon(hero, nt, vs.nhatThach); truMon(hero, bc, vs.banCo);
    const id = idTS(loaiK, "vs", 0);
    if (!capMonVang(hero, id, new Set([m1.u]))) { hoan(); return loi(409, "Hành trang đã đầy!", "het-o"); }
    const ket = `Chế tạo ${tenMon("hk:" + id)} thành công!`;
    if (!await ghi(khoa, ket)) return DA_GIAO_DICH();
    return tra(ket, { nhan: { k: "hk:" + id, ten: tenMon("hk:" + id), n: 1 } });
  }

  if (viec === "phantach") {
    if (!validUID(body.u)) return loi(400, "Mã vật phẩm không hợp lệ");
    const u = Number(body.u), kieu = String(body.kieu || "");
    if (kieu !== "manh" && kieu !== "tiendong") return loi(400, "Kiểu phân tách không có");
    const b = bag().find((x) => x && Number(x.u) === u);
    if (!pin([b])) return loi(409, "Vật phẩm đã thay đổi — hãy mở lại giao dịch");
    const khoa = khoaBienLai("phantach", { u, kieu }, [b]);
    const daRo = await khoanCu(khoa); if (daRo) return daRo;
    const id = b ? idCua(b.k) : 0;
    if (!b || !V.items[b.k]) return loi(409, "Vật phẩm này không phải đồ Hoàng Kim, không thể phân tách!");
    const n = thuongPhanTach(tenMon(b.k), id);
    if (n < 0) return loi(409, "Vật phẩm này không phải đồ Hoàng Kim, không thể phân tách!");
    if (n === 0) return loi(409, "Trang bị Kim Phong và Thiên Hoàng không thể phân tách!");
    bag().splice(bag().indexOf(b), 1);
    if (kieu === "manh") {
      if (!nhanMon(hero, {k: TS.phanTach.manh, n})) { hoan(); return loi(409, "Hành trang không đủ chỗ cho toàn bộ mảnh", "het-o"); }
    } else hero.xu = Math.max(0, Number(hero.xu) || 0) + n;
    const ten = kieu === "manh" ? `${n} ${tenMon(TS.phanTach.manh)}` : `${nf(n)} Tiền Đồng`;
    if (!await ghi(khoa, ten)) return DA_GIAO_DICH();
    return tra(`Rã thành công! Nhận được ${ten}.`, { nhan: kieu === "manh" ? { k: TS.phanTach.manh, ten: tenMon(TS.phanTach.manh), n } : { xu: n } });
  }
  return loi(400, "việc chưa hỗ trợ: " + viec);
}
