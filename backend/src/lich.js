// LỊCH HOẠT ĐỘNG dùng chung (F11): đọc bảng lich_hd (quản trị đặt), tính "đang diễn ra" / "mấy phút nữa".
// Giờ tính theo giờ Việt Nam (UTC+7) như client; mỗi hoạt động có thể có nhiều mốc "HH:MM,HH:MM".
import { LICH_MAC } from "./util.js";

export async function dsLich(env, now = Date.now()) {
  const gioVN = new Date(now + 7 * 3600e3);
  const ngay = gioVN.toISOString().slice(0, 10);
  let ds = [], source = 'configured';
  try {
    const rows = await env.DB.prepare("SELECT id, ten, gio, bat FROM lich_hd ORDER BY id").all();
    ds = rows.results || [];
  } catch { ds = []; source = 'unavailable'; }
  if (!ds.length && source === 'configured') { ds = LICH_MAC.map((m) => ({ id: m.id, ten: m.ten, gio: m.gio, bat: 1 })); source = 'default'; }
  const phutNay = gioVN.getUTCHours() * 60 + gioVN.getUTCMinutes();
  const dsOut = ds.map((r) => {
    const moc = String(r.gio || "").split(",").map((s) => s.trim()).filter(Boolean).map((s) => {
      const [h, m] = s.split(":").map(Number);
      return Number.isFinite(h) ? h * 60 + (Number.isFinite(m) ? m : 0) : null;
    }).filter((x) => x != null).sort((a, b) => a - b);
    const gio = moc.map((x) => p2(Math.floor(x / 60) % 24) + ":" + p2(x % 60));
    let toi = null, dang = false;
    if (r.bat && moc.length) {
      const ke = moc.find((x) => x >= phutNay);
      if (moc.some((x) => phutNay >= x && phutNay < x + 10)) dang = true;
      const p = ke != null ? ke : moc[0] + 1440;
      toi = now + (p - phutNay) * 60000;
    }
    return { id: r.id, ten: r.ten, gio, gioText: String(r.gio || ""), thu: r.thu ?? null, dai: r.dai ?? null,
      bat: !!r.bat, mo: !!r.bat, toi, dang, ...(r.bat ? {} : { lyDo: 'tam-dung' }) };
  });
  // Version only changes when the schedule changes (not on the daily clock).
  const tcv = fnv(dsOut.map((x) => [x.id, x.ten, x.gioText, x.bat, x.thu, x.dai].join(':')).join('|'));
  return { ds: dsOut, source, ngay, phutNay, luc: now, t: now, tcv };
}
const p2 = (n) => String(n).padStart(2, '0');
function fnv(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return 'v' + h.toString(16).padStart(8, '0');
}
