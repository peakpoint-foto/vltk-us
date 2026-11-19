// Quyết toán Tống Kim — dùng chung cho HTTP (api/tongkim.js) và Durable Object (tongkim-score.js).
// Chạy lại được: biên nhận có khoá xác định (tk_thuong.khoa) + cờ tk_tran.tra_thuong chỉ đổi một lần,
// nên crash giữa chừng hoặc hai bên cùng chốt cũng không mất/không nhân đôi thưởng.
import EXP_TABLE from "./exp-table.json";
import TK_SHOP from "./tong-kim-shop.json";
import { chanNT } from "./nguyentu.js";
import { tkSchema, d1Like } from "./tk-schema.js";

// Trận đã đóng nhưng chưa quyết toán. Không giới hạn tuổi: biên nhận kiểu cũ (khoa NULL)
// và backfill lúc nâng schema đã chặn việc trả thưởng hồi tố.
export async function tranChoChot(db) {
  const raw = d1Like(db);
  return raw.prepare(
    "SELECT id, bai, diem_tong, diem_kim, thang, huy, tra_thuong, ket_luc FROM tk_tran " +
    "WHERE trang_thai = 2 AND tra_thuong = 0 ORDER BY id DESC LIMIT 1").first();
}

// Quét trận treo (DO/HTTP lỗi giữa chừng) — gọi từ menu Mộ binh quan, không cần quản trị.
export async function quetTranTreo(db, limit = 1) {
  const raw = d1Like(db);
  await tkSchema(db);
  const ds = (await raw.prepare("SELECT id FROM tk_tran WHERE trang_thai = 2 AND tra_thuong = 0 ORDER BY id LIMIT ?").bind(Math.max(1, Math.min(5, limit | 0))).all()).results || [];
  const xong = [];
  for (const row of ds) {
    const kq = await chotTran(db, row.id).catch((e) => { console.error("tong-kim quet treo", row.id, e && e.message); return null; });
    if (kq) xong.push(kq);
  }
  return xong;
}

export async function bienNhanTran(raw, tranId) {
  return (await raw.prepare("SELECT id, user_id, slot, ten, hang, exp, gold, diem, da_nhan FROM tk_thuong WHERE tran_id = ? ORDER BY hang").bind(tranId).all()).results || [];
}

export async function chotTran(db, tranId) {
  const raw = d1Like(db);
  await tkSchema(db);
  const t = await raw.prepare("SELECT id, diem_tong, diem_kim, thang, huy, tra_thuong FROM tk_tran WHERE id = ?").bind(tranId).first();
  if (!t) return null;
  if (Number(t.tra_thuong) === 1) return { id: tranId, daChot: true, dsThuong: await bienNhanTran(raw, tranId) };
  const thang = t.thang == null ? -1 : Number(t.thang);
  const huy = Number(t.huy) === 1;
  // Biên nhận kiểu cũ (khoa NULL, do worker trước bản vá tạo) nghĩa là trận đã được trả thưởng:
  // chỉ đánh dấu đã chốt, không tạo thêm, không cộng điểm lần hai.
  const cu = await raw.prepare("SELECT COUNT(*) AS n, SUM(CASE WHEN khoa IS NULL THEN 1 ELSE 0 END) AS cu FROM tk_thuong WHERE tran_id = ?").bind(tranId).first();
  if (Number(cu && cu.n) > 0 && Number(cu && cu.cu) === Number(cu && cu.n)) {
    await raw.prepare("UPDATE tk_tran SET tra_thuong = 1 WHERE id = ? AND tra_thuong = 0").bind(tranId).run();
    return { id: tranId, daChot: true, thang, huy, boQua: [], dsThuong: await bienNhanTran(raw, tranId) };
  }
  const boQua = [];
  if (!huy) {
    // Danh tính lấy từ tk_nguoi (user_id/slot máy chủ ghi khi PvP), không tra theo tên.
    const bang = (await raw.prepare("SELECT ten, phe, ha, chet, user_id, slot FROM tk_nguoi WHERE tran_id = ? ORDER BY ha DESC, chet ASC").bind(tranId).all()).results || [];
    for (let i = 0; i < bang.length; i++) {
      const r0 = bang[i], hang = i + 1;
      const uid = Number(r0.user_id) | 0, o = Number(r0.slot);
      if (!(uid > 0) || !Number.isInteger(o) || o < 0 || o > 2) { boQua.push(r0.ten); continue; } // bản ghi cũ không có danh tính máy chủ
      const rowNv = await raw.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(uid, o).first();
      if (!rowNv) continue;
      const hv = JSON.parse(rowNv.data);
      const lvl = Math.max(1, Number(hv.lvl) || 1);
      const need = EXP_TABLE[Math.min(Math.max(lvl - 1, 0), EXP_TABLE.length - 1)] || 1e9;
      const thangPhe = thang < 0 ? -1 : thang;
      const nen = thangPhe < 0 ? 1.5 : (r0.phe | 0) === thangPhe ? 2 : 1;
      const heSo = nen * (hang === 1 ? 1.5 : hang === 2 ? 1.25 : hang === 3 ? 1.1 : 1);
      const exp = Math.max(1, Math.round(need * 0.01 * heSo));
      const gold = Math.round((thangPhe >= 0 && (r0.phe | 0) === thangPhe ? 50000 : 20000) * heSo);
      const diemTk = Math.round((thangPhe >= 0 && (r0.phe | 0) === thangPhe ? 100 : 20) * (hang === 1 ? 1.5 : 1));
      const mon = [];
      const soMon = (thangPhe >= 0 && (r0.phe | 0) === thangPhe) ? (hang === 1 ? 2 : 1) : (hang === 1 ? 1 : 0);
      for (let k = 0; k < soMon; k++) {
        const [iid0] = TK_SHOP[(hang + k) % TK_SHOP.length];
        mon.push({ u: iid0, n: 1, k: "srv:" + iid0 });
      }
      await raw.prepare(
        "INSERT OR IGNORE INTO tk_thuong (khoa, user_id, slot, tran_id, ten, phe, ha, chet, hang, exp, gold, diem, mon, da_nhan, cho_nhan, luc) " +
        "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,'[]',datetime('now'))")
        .bind(`tk:${tranId}:${uid}:${o}`, uid, o, tranId, r0.ten, r0.phe | 0, r0.ha | 0, r0.chet | 0, hang, exp, gold, diemTk, JSON.stringify(mon)).run();
    }
  }
  // Điểm phe + cờ chốt trong MỘT lô: cờ chỉ đổi 0 → 1 nên chỉ một lần cộng điểm.
  const lenh = [];
  if (!huy) {
    const phe = (await raw.prepare("SELECT user_id, slot, phe FROM tong_kim WHERE phe >= 0").all()).results || [];
    const thuong = (p) => (thang < 0 ? 50 : p === thang ? 100 : 20);
    for (const r of phe) lenh.push(raw.prepare("UPDATE tong_kim SET diem = diem + ?, luc = datetime('now') WHERE user_id = ? AND slot = ?").bind(thuong(r.phe), r.user_id, r.slot));
  }
  lenh.push(raw.prepare("UPDATE tk_tran SET tra_thuong = 1 WHERE id = ? AND tra_thuong = 0").bind(tranId), chanNT(raw));
  let daChot = false;
  try { await raw.batch(lenh); }
  catch (e) {
    if (!/chan_nt|NOT NULL constraint/i.test(String(e && e.message))) throw e;
    daChot = true; // bên kia đã chốt xong trước
  }
  return { id: tranId, daChot, thang, huy, boQua, dsThuong: await bienNhanTran(raw, tranId) };
}
