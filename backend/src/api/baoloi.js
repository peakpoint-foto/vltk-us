// /api/bao-loi (A): người chơi báo lỗi từ trong game. Bảng bao_loi.
// Luật: đăng nhập; tối đa 5 lần/GIỜ/tài khoản (gioihan-viec); nội dung 1..1000 ký tự; tự đính nhân vật/bản đồ/toạ độ/thiết bị.
// Quản trị: viec `bao-loi` (xem, lọc trạng thái, 50 dòng/trang) + `bao-loi-doc` (đánh dấu đã đọc).
import { SO_O, json, loi } from "../util.js";
import { GH } from "../gioihan.js";
import { chanViec } from "../gioihan-viec.js";

const LOAI = new Set(["hien-thi", "chuc-nang", "do-tien", "ket-noi", "khac"]);

export async function baoLoi(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }

  const g = GH.baoLoi;
  const noiDung = String(body.noiDung || "").trim();
  if (!noiDung) return loi(400, "Chưa nhập nội dung báo lỗi");
  if (noiDung.length > g.dai) return loi(400, `Nội dung tối đa ${g.dai} ký tự`, "qua-dai");
  const loai = LOAI.has(body.loai) ? body.loai : "khac";

  // 5 lần/giờ/tài khoản (cửa sổ cố định, đếm bằng D1 nên đúng trên nhiều isolate)
  const ch = await chanViec(env, nd, "bao-loi", { toiDa: g.moiGio, cuaMs: 3600e3, thongDiep: "Báo lỗi quá nhiều" });
  if (ch) return ch;

  // vị trí: ưu tiên máy chủ giữ (srv.vt); nếu chưa có nhịp nào thì lấy vị trí client khai (dữ liệu CHẨN ĐOÁN, không dùng cho luật chơi)
  const vt = (hero.srv && hero.srv.vt) || {};
  const soNguyen = (v, min, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0; };
  const mapId = (Number(vt.z) | 0) || soNguyen(body.mapId, 0, 2000);
  const px = (Number(vt.z) | 0) ? Math.round(Number(vt.x) || 0) : soNguyen(body.x, -1000000, 1000000);
  const py = (Number(vt.z) | 0) ? Math.round(Number(vt.y) || 0) : soNguyen(body.y, -1000000, 1000000);
  const thietBi = String(body.thietBi || "").slice(0, 160);
  const banDung = String(body.banDung || "").slice(0, 40);
  await env.DB.prepare(
    "INSERT INTO bao_loi (user_id, tai_khoan, ten_nv, slot, loai, noi_dung, map_id, x, y, thiet_bi, ban_dung, trang_thai, luc) " +
    "VALUES (?,?,?,?,?,?,?,?,?,?,?, 'moi', datetime('now'))"
  ).bind(nd.id, nd.ten, hero.name || "", slot, loai, noiDung, mapId, px, py, thietBi, banDung).run();

  return json({ ok: true, msg: "Đã nhận báo lỗi — cảm ơn bạn!" });
}
