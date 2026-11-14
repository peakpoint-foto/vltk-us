// /api/diem-danh (F16): điểm danh hằng ngày. Bảng diem_danh (mỗi ngày một dòng, khoá user+slot+ngay).
// Thưởng: vàng + thuốc, KHÔNG EXP (giữ kinh tế không bị bơm); ngày thứ 7 của chuỗi tặng 1 món tiện ích.
// Ngày do MÁY CHỦ tính theo giờ Việt Nam (ymdVN); chuỗi đứt nếu bỏ một ngày.
import { SO_O, json, loi } from "../util.js";
import { GH } from "../gioihan.js";
import { ymdVN, soNgay } from "../gio.js";
import { nhanMon } from "../tui.js";
import { chanNT, chayNT } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";

const MON_NGAY7 = "townportal:1";   // tiện ích: bùa về thành (1 món), chỉ ngày thứ 7 của chuỗi

export async function diemDanh(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const raw = env.DB.raw;
  const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại nhận thưởng");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }

  const g = GH.diemDanh, ngay = ymdVN();
  const cuoi = await env.DB.prepare("SELECT ngay, chuoi FROM diem_danh WHERE user_id = ? AND slot = ? ORDER BY ngay DESC LIMIT 1")
    .bind(nd.id, slot).first();
  const daNhan = !!(cuoi && Number(cuoi.ngay) === ngay);
  const chuoiHomNay = daNhan ? Math.max(1, Number(cuoi.chuoi) || 1)
    : cuoi && soNgay(Number(cuoi.ngay), ngay) === 1 ? Math.max(1, Number(cuoi.chuoi) || 1) + 1 : 1;
  const info = () => ({
    ngay, daNhan, chuoi: chuoiHomNay,
    laNgay7: chuoiHomNay % g.chuKy === 0,
    thuong: { vang: g.vang, thuoc: g.thuoc, mon: chuoiHomNay % g.chuKy === 0 ? MON_NGAY7 : null },
    chuKy: g.chuKy,
  });

  const viec = body.viec || "mo";
  if (viec === "mo" || viec === "ds") return json({ dd: info() });
  if (viec !== "nhan") return loi(400, "việc chưa hỗ trợ: " + viec);
  if (daNhan) return loi(409, "Hôm nay đã điểm danh rồi", "da-nhan");

  hero.gold = (Number(hero.gold) || 0) + g.vang;
  if (!nhanMon(hero, { k: "potion:1", n: g.thuoc }) ||
      (chuoiHomNay % g.chuKy === 0 && !nhanMon(hero, { k: MON_NGAY7, n: 1 }))) return loi(409, "Hành trang không đủ chỗ nhận thưởng");
  await chayNT(raw, [
    ...activityWrite(raw, nd.id, slot, hero, row),
    raw.prepare("INSERT OR IGNORE INTO diem_danh (user_id, slot, ngay, chuoi, thuong, luc) VALUES (?,?,?,?,?,datetime('now'))")
      .bind(nd.id, slot, ngay, chuoiHomNay, `vang ${g.vang} + thuoc ${g.thuoc}` + (chuoiHomNay % g.chuKy === 0 ? ` + ${MON_NGAY7}` : "")), chanNT(raw),
  ]);

  const tin = `Điểm danh ngày ${chuoiHomNay}: +${g.vang} vàng, +${g.thuoc} thuốc` +
    (chuoiHomNay % g.chuKy === 0 ? `, +1 ${MON_NGAY7} (ngày thứ ${g.chuKy})` : "");
  return json({ dd: info(), nv: { gold: hero.gold, bag: hero.bag }, msg: tin, tin: [tin] });
}
