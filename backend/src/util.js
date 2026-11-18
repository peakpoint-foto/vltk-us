// Tiện ích dùng chung: phiên (cookie HMAC), băm mật khẩu, JSON/lỗi, thông tin server.
import { UT } from "./uy-thac-luat.js";
import { TAN_THU } from "./tan-thu-vong.js";
import { TANG_ICH } from "./tang-ich-doi.js";
import { GIA_BAN_NGUON } from "./gia-ban-nguon.js";
import { XU, PHI_TIEP } from "./dangnhap.js";
import { GH } from "./gioihan.js";
import GIA from "./gia-mon.json";
import IX from "./tb-index.json";
import QVC from "./quai-vc.json";
import TC from "./thuong-cap.json";
import { RUONG_MO_GIA, LUONG_MOT_XU } from "./kho.js";
import { QC_ENABLED_ZONES } from './quai-chung-rules.js';
import {realmPolicy} from './realm-policy.js';
import KTC_GIA from './ktc-gia.json';
import { TUI_HOI } from './tui-hoi.js';
import {coTheBan} from './vat-dung.js';
// K1: món đang có giá ở Kỳ Trân Các (Xu) hoặc Phúc Duyên mà máy chủ chưa cài công dụng → client ẩn, thanh.js từ chối mua
const KTC_AN=[...new Set([...Object.keys(KTC_GIA.xu||{}),...Object.keys(KTC_GIA.pd||{})])].filter(k=>!coTheBan(k)).sort();
export const TEN_COOKIE = "phien";

// Giá gốc vũ khí theo bậc (1…10) cho client (luat().vuKhi.gia[cl-1], dùng khi sửa đồ):
// lấy từ bảng giá PC (gia-mon.json) + bậc theo cấp yêu cầu (tb-index.json: lv 1, 9, 18 …).
const GIA_VU_KHI = (() => {
  const gia = GIA.gia || {};
  const ds = IX.mon && IX.mon.meleeweapon ? IX.mon.meleeweapon : [];
  const lvs = [...new Set(ds.map(([, lv]) => lv))].sort((a, b) => a - b).slice(0, 10);
  return lvs.map((lv) => {
    const mon = ds.find(([, l]) => l === lv);
    return mon ? Number(gia["meleeweapon:" + mon[0]]) || 0 : 0;
  });
})();

// Lịch hoạt động mặc định (quản trị sửa được trong bảng lich_hd)
export const LICH_MAC = [
  { id: 1, ten: "Phong Hỏa Liên Thành (thủ thành Biện Kinh)", gio: "19:00" },
  { id: 2, ten: "Tống Kim chiến trường", gio: "20:00" },
  { id: 3, ten: "Phú Quý Cẩm Hạp (Thần Tài)", gio: "12:00" },
  { id: 4, ten: "Vượt Ải — Thách thức thời gian", gio: "21:00" },
];
export const SO_O = 3;
export const DO_PHONG = "zone-0";   // Durable Object giữ kênh tức thời (client mở /api/ws không kèm ?zone=)

// ----------------------------------------------------------------- tiện ích
export const enc = new TextEncoder();

export function b64u(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function unb64u(s) {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "=".repeat((4 - (t.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}
export function loi(status, message, ma) {
  return json({ loi: message, ...(ma ? { ma } : {}) }, status);
}

export async function bamMatKhau(mk, muoi) {
  const key = await crypto.subtle.importKey("raw", enc.encode(mk), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: muoi, iterations: 100000 /* Workers giới hạn 100k vòng PBKDF2 */ }, key, 256);
  return hex(bits);
}

// ----------------------------------------------------------------- session
// Khoá ký phiên: BẮT BUỘC có env.SESSION_KEY. Không dùng giá trị mặc định —
// chuỗi mặc định nằm trong mã nguồn công khai, ai đọc mã là tự ký được cookie quản trị.
function khoaPhien(env) {
  const s = env.SESSION_KEY;
  if (!s) throw new Error("Thiếu SESSION_KEY (npx wrangler secret put SESSION_KEY) — từ chối ký/kiểm phiên");
  return enc.encode(s);
}

export async function ky(env, payload) {
  const raw = b64u(enc.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey("raw", khoaPhien(env), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(raw));
  return raw + "." + b64u(mac);
}
export async function mo(env, cookie) {
  if (!cookie || cookie.length > 2048) return null;
  const [raw, mac] = cookie.split(".");
  if (!raw || !mac) return null;
  const key = await crypto.subtle.importKey("raw", khoaPhien(env), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  let signature;
  try { signature = unb64u(mac); } catch { return null; }
  const ok = await crypto.subtle.verify("HMAC", key, signature, enc.encode(raw));
  if (!ok) return null;
  let payload;
  try { payload = JSON.parse(new TextDecoder().decode(unb64u(raw))); } catch { return null; }
  if (!payload || !Number.isFinite(payload.t) || payload.t < Date.now() || !Number.isInteger(payload.u)) return null;
  return payload;
}
export function docCookie(cookie, maxAge = 604800) {
  return `${TEN_COOKIE}=${cookie}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

// Use inside the same D1 batch as password/lock changes. Revokes every device.
export function lenhThuHoiPhien(env, userId) {
  return env.DB.prepare('INSERT INTO portal_account_versions(user_id,version) VALUES (?,1) ON CONFLICT(user_id) DO UPDATE SET version=version+1').bind(userId);
}

export async function nguoiDung(request, env) {
  const cookie = (request.headers.get("Cookie") || "").split(";").map((s) => s.trim()).find((s) => s.startsWith(TEN_COOKIE + "="));
  const phien = await mo(env, cookie ? cookie.slice(TEN_COOKIE.length + 1) : "");
  if (!phien) return null;
  const row = await env.DB.prepare("SELECT u.id, u.ten, u.admin, COALESCE(v.version,0) AS phien_version, k.user_id AS locked, k.den AS locked_until FROM users u LEFT JOIN portal_account_versions v ON v.user_id=u.id LEFT JOIN khoa_tk k ON k.user_id=u.id WHERE u.id = ?").bind(phien.u).first();
  if (!row || Number(phien.v || 0) !== Number(row.phien_version)) return null;
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  if (row.locked != null && (!row.locked_until || String(row.locked_until) > now)) return null;
  return {id:row.id,ten:row.ten,admin:row.admin,phien_version:row.phien_version};
}

export async function danhSachNv(env, userId) {
  const rows = await env.DB.prepare("SELECT slot, data FROM characters WHERE user_id = ? ORDER BY slot").bind(userId).all();
  const nv = new Array(SO_O).fill(null);
  for (const r of rows.results || []) {
    try { nv[r.slot] = JSON.parse(r.data); } catch { /* bỏ qua bản ghi hỏng */ }
  }
  return nv;
}

// ----------------------------------------------------------------- server info (client dùng cho luật chơi)
// Client đọc Net.me.sv.luat (main.js: luat()), và trước đây backend gốc gửi kèm trong /api/toi.
// Bộ khoá tối thiểu cùng hình dạng với server tham chiếu. Soát 11/11/2026 (tools/chuan-hoa/luat-web.mjs):
//   • bỏ `chong`, `haoMon` — client không còn chỗ nào đọc (0 chỗ trong src/game);
//   • `banLai`/`giaBan`/`vuKhi` nay do MÁY CHỦ gửi số thật (trước là 0,5 / 20 / {} nên tooltip lệch server);
//   • các nhánh nâng cao (quaiChung, canBang…) vẫn để rỗng, client dùng mặc định của nó.
export function svInfo(env) {
  const policy=['ctc','phlt'].includes(env.REALM_ID)?realmPolicy(env):null;
  return {
    server: 1,
    realmId:policy?.realmId??null,
    name: env.SERVER_NAME || "Đồ xanh",
    luat: {
      sua: { gia: 1, dong: 1 },
      vuKhi: { gia: GIA_VU_KHI },
      uyThac: { vangGiay: UT.vangGiay, tiLe: UT.tiLe, gioNgay: UT.gioNgay, gioMienPhi: UT.gioMienPhi, gioMoiBch: UT.gioMoiBch },   // luật ủy thác (uy-thac.js); máy chủ chỉ chốt khi công tắc "uy-thac" bật
      ktcAn: KTC_AN,   // K1: món Kỳ Trân Các / Phúc Duyên tạm ngừng bán (chưa có công dụng trên máy chủ)
      dangNhap: policy?{enabled:false,xu:[],phiTiep:0}:{xu: XU, phiTiep: PHI_TIEP },
      ruongChuy: 0,
      ruongXanh: {},
      ruong: { moRong: RUONG_MO_GIA },
      tienTrang: policy?{enabled:!!policy.exchange,luongMotXu:policy.exchange?.goldPerXu??0,weeklyLimit:policy.exchange?.weeklyLimit??0}:{enabled:true,luongMotXu: LUONG_MOT_XU},
      choTroi: { thue: GH.choTroi.thue },
      thuongCap: TC.moc.map((m) => Number(m.cap) | 0),
      tanThu: TAN_THU,   // vòng sáng tân thủ dưới cấp 100 (tan-thu-vong.js); client bỏ qua bản đồ trong khongO (PK / chiến trường)
      tuiHoi: TUI_HOI,   // Túi hồi tân thủ (ms:5131): hồi mỗi giây khi nằm trong túi, dưới capDuoi cấp
      tangIchDoi: TANG_ICH,   // tăng ích tổ đội chỉ ở bản quái chung (tang-ich-doi.js)
      // QUÁI CHUNG (11/11/2026): bãi chạy chế độ "quái dùng chung" như PC (mọi người thấy cùng một con,
      // máu do máy chủ giữ). Trước đây để {} nên client KHÔNG BAO GIỜ vào chế độ chung ⇒ phòng quái chung
      // (backend/src/phong/quai-chung.js) là mã chết. Thí điểm bãi 319 (Lâm Du Quan).
      quaiChung: { bai: [...QC_ENABLED_ZONES], thuong: 1 },
      satThu: {},
      mua: 60,
      mang: 0,
      // ---- quái có võ công: MÁY CHỦ quyết (backend/src/quai-vc.json). Trước đây để {} nên client
      // không gán được chiêu nào -> quái không ra chiêu, không ai kiểm soát được.
      voCong: Object.keys(QVC.chieu1x || {}),
      quaiVoCong: QVC,
      banLai: GH.ban.heSo,
      giaBan: GH.ban.macDinh,
      giaBanMon: GIA_BAN_NGUON,
      thieuCap: 0,
      noiCong: 0,
      // SỐ QUÁI MỖI BÃI (11/11/2026): trước đây để {} nên client dùng mặc định 16 con/bãi
      // (người chơi báo "spawn quá ít"); nay máy chủ gửi số này, chỉnh một chỗ ở GH.quai.soQuai.
      canBang: { soQuai: GH.quai.soQuai },
    },
  };
}

// ----------------------------------------------------------------- Durable Object: hiện diện + chat
