// Cấu hình máy chủ lưu ở bảng cau_hinh (khoa -> JSON): ghim chat, bảo trì. Đệm 5 giây trong isolate để không đọc D1 mỗi yêu cầu.
import { damBaoBang } from "./schema.js";

const dem = new Map();   // khoa -> { t, v }

export async function docCauHinh(env, khoa, opts = {}) {
  const c = dem.get(khoa), now = Date.now();
  if (c && now - c.t < 5000) return c.v;
  let v = null;
  try {
    await damBaoBang(env);
    const r = await env.DB.prepare("SELECT gia FROM cau_hinh WHERE khoa = ?").bind(khoa).first();
    v = r && r.gia ? JSON.parse(r.gia) : null;
  } catch (e) {
    if (opts.strict) { dem.delete(khoa); throw e; }
    v = null;
  }
  dem.set(khoa, { t: now, v });
  return v;
}

// Cập nhật đệm 5 giây sau khi đã ghi chắc chắn thành công (tránh đọc lại bản cũ).
export function nhoCauHinh(khoa, v) {
  dem.set(khoa, { t: Date.now(), v });
}

export async function datCauHinh(env, khoa, v) {
  await damBaoBang(env);
  await env.DB.prepare("INSERT INTO cau_hinh (khoa, gia) VALUES (?,?) ON CONFLICT(khoa) DO UPDATE SET gia = excluded.gia")
    .bind(khoa, JSON.stringify(v)).run();
  dem.set(khoa, { t: Date.now(), v });
}

// Xoá đệm của một khoá (khi cấu hình bị ghi ngoài đường datCauHinh, ví dụ SQL tắt nhanh).
export function quenCauHinh(khoa) {
  dem.delete(khoa);
}

// Bảo trì đang hiệu lực? { den (ms), loi, cau } hoặc null (hết hạn thì coi như đã tắt)
export async function baoTriDangMo(env) {
  const bt = await docCauHinh(env, "bao_tri");
  return bt && Number(bt.den) > Date.now() ? bt : null;
}

export function cauBaoTri(den, loi) {
  const v = new Date(Number(den) + 7 * 3600e3), p2 = (n) => String(n).padStart(2, "0");
  return `Máy chủ đang bảo trì, mở lại lúc ${p2(v.getUTCHours())}:${p2(v.getUTCMinutes())} ngày ${p2(v.getUTCDate())}/${p2(v.getUTCMonth() + 1)} (giờ Việt Nam).` + (loi ? " " + loi : "");
}
