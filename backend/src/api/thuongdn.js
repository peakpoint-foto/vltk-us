// Endpoint /api/thuong-dn — thưởng đăng nhập liên tục 42 ngày (tách khỏi index.js).
// Hợp đồng client: xem ở backend/src/dangnhap.js (đầu tệp).
import { SO_O, json, loi } from "../util.js";
import { SO_NGAY, PHI_TIEP, XU, trangThai } from "../dangnhap.js";
import { damBaoBang } from "../schema.js";
import { chanNT, chayNT } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";

const ngay = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);

export async function thuongDn(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const raw = env.DB.raw;
  const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại nhận thưởng");
  let hero;
  try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  await damBaoBang(env);

  const st0 = await env.DB.prepare("SELECT n, da FROM thuong_dn WHERE user_id = ?").bind(nd.id).first();
  const homNay = ngay(), homQua = ngay(Date.now() - 864e5);
  let { n, da, daHomNay } = trangThai(st0 || {}, homNay, homQua);
  const luu = async () => {
    const marker = st0
      ? raw.prepare("UPDATE thuong_dn SET n = ?, da = ?, luc = datetime('now') WHERE user_id = ? AND n IS ? AND da IS ?").bind(n, da, nd.id, st0.n, st0.da)
      : raw.prepare("INSERT OR IGNORE INTO thuong_dn (user_id,n,da,luc) VALUES(?,?,?,datetime('now'))").bind(nd.id,n,da);
    await chayNT(raw, [...activityWrite(raw, nd.id, slot, hero, row), marker, chanNT(raw)]);
  };
  const tt = () => ({ n, da: daHomNay ? 1 : 0 });

  // ---- nhận thưởng một ngày
  if (body.nhan != null) {
    const i = Number(body.nhan) | 0;
    if (daHomNay) return loi(409, "Hôm nay đã nhận thưởng rồi", "thuong-dn");
    if (n > SO_NGAY) return loi(409, "Đã nhận đủ 42 ngày — chọn nhận lại từ đầu", "thuong-dn");
    if (i !== n) return loi(409, `Chưa tới ngày ${i} (hôm nay là ngày ${n})`, "thuong-dn");
    const xu = XU[i - 1] || 0;
    hero.xu = (Number(hero.xu) || 0) + xu;
    da = homNay; daHomNay = true;
    n = i >= SO_NGAY ? SO_NGAY + 1 : i + 1;
    await luu();
    return json({ nv: hero, tt: tt(), msg: `Nhận thưởng đăng nhập ngày ${i}: +${xu} xu` });
  }

  // ---- nhận lại từ đầu (trả phí) hoặc bắt đầu lại
  if (body.chon === "tra" || body.chon === "lai") {
    if (body.chon === "tra") {
      if (n <= SO_NGAY) return loi(409, "Chưa hoàn tất chuỗi thưởng đăng nhập", "thuong-dn");
      if ((Number(hero.xu) || 0) < PHI_TIEP) return loi(409, `Cần ${PHI_TIEP} xu để nhận lại từ đầu`, "thuong-dn");
      hero.xu = (Number(hero.xu) || 0) - PHI_TIEP;
    }
    n = 1;
    // Reset progression, but never erase today's successful claim.
    da = daHomNay ? homNay : "";
    await luu();
    return json({ nv: hero, tt: tt(), msg: body.chon === "tra" ? `Đã trả ${PHI_TIEP} xu — bắt đầu lại từ ngày 1` : "Bắt đầu lại từ ngày 1" });
  }

  // ---- xem
  return json({ tt: tt(), ...(n > SO_NGAY ? { hoi: 1 } : {}) });
}
