// G6: lưu IP ĐÃ BĂM (SHA-256 + muối máy chủ) cho đăng nhập/đăng ký — phục vụ phát hiện đa tài khoản.
// MẶC ĐỊNH TẮT: bật bằng cau_hinh `luu_ip` = {bat:true} (quản trị viec `luu-ip`).
// Không bao giờ lưu IP thô; muối lấy từ env.IP_SALT (khuyến nghị) hoặc SESSION_KEY (dự phòng).
import { docCauHinh } from "./cauhinh.js";

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export const ipCua = (request) =>
  request.headers.get("CF-Connecting-IP") || request.headers.get("X-Real-IP") || "local";

export async function bamIp(env, ip) {
  const muoi = String(env.IP_SALT || env.SESSION_KEY || "");
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(muoi + "|" + String(ip || "")));
  return hex(buf).slice(0, 32);
}

// Ghi một dòng nhat_ky viec="ip" (boi = tên tài khoản, chi_tiet = 32 hex). Trả 1 nếu đã ghi.
export async function ghiIp(env, ten, ip) {
  try {
    const c = await docCauHinh(env, "luu_ip");
    if (!c || c.bat !== true || !ip) return 0;
    const h = await bamIp(env, ip);
    await env.DB.prepare("INSERT INTO nhat_ky (boi, viec, chi_tiet, luc) VALUES (?,?,?,datetime('now'))")
      .bind(String(ten || "").slice(0, 40), "ip", h).run();
    return 1;
  } catch { return 0; }   // thiếu bảng/cột: không làm hỏng đăng nhập
}
