// Sát thương PvP/trùm do MÁY CHỦ tính (bước 2 của việc giành quyền tính sát thương).
// Chỉ số lấy từ `sock.chiso` — nạp khi vào phòng và làm mới trước tin combat
// từ hàng nhân vật đã kiểm định danh/bãi (phong/index.js) bằng `tinhChiso(hero)`,
// KHÔNG lấy từ số client gửi. Hệ số nằm ở GH.pvp để chỉnh một chỗ.
import { GH, canhBao } from "./gioihan.js";

// ref = mã chiêu ("" = đòn thường), crit = 1 nếu chí mạng
// opts.boss: đang đánh Boss Hoàng Kim -> cộng add_boss_damage (255) của chiso
export function satThuongSauHapThu(raw, target) {
  const flat = Math.max(0, Number(target?.sorb) || 0);
  const pct = Math.min(100, Math.max(0, Number(target?.sorbPct) || 0));
  if (raw <= 0 || (!flat && !pct)) return raw;
  return Math.max(1, Math.floor(Math.max(0, raw - flat) * (1 - pct / 100)));
}

export function satThuongPvp(sock, ref, crit, opts = {}) {
  const C = GH.pvp, c = sock && sock.chiso;
  if (!c || !Array.isArray(c.dmg)) return 0;
  const tb = (c.dmg[0] + c.dmg[1]) / 2;
  const heSo = (ref ? C.heSoChieu : C.heSoThuong) * (crit ? C.crit : 1);
  const bossK = opts.boss && c.bossDmg > 0 ? 1 + c.bossDmg / 100 : 1;
  return Math.max(1, Math.round(tb * heSo * bossK));
}

// CHIÊU CHƯA HỌC (11/11/2026): client tự thi pháp nên server không thấy lúc bấm; nhưng mọi đòn chiêu
// gửi lên đều mang mã chiêu — nhân vật chưa học (không có trong hero.skills do máy chủ giữ) thì BỎ ĐÒN.
// Trả true = phải bỏ. (Cấp/nội lực/hồi chiêu chưa mô hình hoá — xem docs/CHUAN-HOA/BAO-CAO.md §13.)
export function chieuChuaHoc(sock, ref, env) {
  if (!ref) return false;
  const id = String(Number(ref) | 0);
  if (Number(((sock && sock.skills) || {})[id]) > 0) return false;
  canhBao(env || {}, (sock && sock.ten) || "?", "chieu-la", `dùng chiêu ${id} chưa học — bỏ đòn`);
  return true;
}

// ghi cảnh báo khi số client khai lệch quá GH.pvp.lechCanhBao (nghi sửa client)
export function canhBaoLech(env, sock, khai, that) {
  if (!(khai > 0) || !that) return false;
  if (Math.abs(khai - that) <= that * GH.pvp.lechCanhBao) return false;
  canhBao(env, sock.ten, "pvp-dmg", `client khai ${khai} / server ${that}`);
  return true;
}

// Đòn có bị BỎ không: client khai quá lớn so với số server tính (> gấp GH.pvp.lechBoDon lần).
// Chỉ cắt khi khai CAO hơn — client báo thấp hơn không phải lợi dụng (chỉ thiệt cho họ),
// và client thật có thể lệch do chiêu/bùa mà server chưa mô hình hoá hết.
export function boDonLech(env, sock, khai, that) {
  if (!(khai > 0) || !that) return false;
  if (khai <= that * GH.pvp.lechBoDon) return false;
  canhBao(env, sock.ten, "pvp-dmg-bo", `client khai ${khai} > ${GH.pvp.lechBoDon}× server ${that} — bỏ đòn`);
  return true;
}
