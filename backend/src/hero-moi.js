// Máy chủ DỰNG nhân vật mới (KIỂM PHÁT HÀNH 11/11/2026). Trước đây POST /api/nv/:slot lưu NGUYÊN hero client gửi
// (cấp 200, 2 tỉ vàng, 99 món… đều qua). Nay client chỉ chọn: tên, giới, hệ, ngoại hình — mọi số khác do máy chủ đặt.
import START from "./char-start.json";
import {initializeMovementAnchor} from './movement-anchor.js';

// Tên: 2–14 ký tự sau khi gộp khoảng trắng; cấm ký tự điều khiển và < > & " ' ` \ (chống chèn HTML khi client dựng innerHTML).
export function chuanTen(raw) {
  const t = String(raw ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
  if (t.length < 2) return { loi: "Tên nhân vật cần ít nhất 2 ký tự" };
  if ([...t].length > 14) return { loi: "Tên nhân vật tối đa 14 ký tự" };
  if (/[\u0000-\u001f\u007f<>&"'`\\]/.test(t)) return { loi: "Tên nhân vật có ký tự không hợp lệ" };
  return { ten: t };
}

export function taoHeroMoi(slot, tho, now = Date.now()) {
  const kq = chuanTen(tho && tho.name);
  if (kq.loi) return { loi: kq.loi };
  const sex = tho.sex === "f" ? "f" : "m";
  const series = Number(tho.series);
  if (!Number.isInteger(series) || series < 0 || series > 4) return { loi: "Hệ ngũ hành không hợp lệ" };
  const start = START.start.find((s) => s.series === series && s.sex === (sex === "f" ? 1 : 0));
  if (!start) return { loi: "Không có chỉ số khởi điểm" };
  let looks = {};
  try { const s = JSON.stringify(tho.looks ?? {}); if (tho.looks && typeof tho.looks === "object" && !Array.isArray(tho.looks) && s.length <= 2000) looks = JSON.parse(s); } catch { /* bỏ */ }
  const hero={ v: 1, slot, name: kq.ten, server: 0, sex, fac: null, facKey: null, series, lvl: 1, exp: 0, gold: 0, start: { ...start },
    looks, attr: { str: 0, dex: 0, vit: 0, eng: 0 }, pts: 0, skPts: 0, zone: null, created: now, last: now };
  initializeMovementAnchor(hero,now);
  return {hero};
}
