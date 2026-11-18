// LỊCH HOẠT ĐỘNG dùng chung (F11): đọc bảng lich_hd (quản trị đặt), tính "đang diễn ra" / "mấy phút nữa".
// Giờ tính theo giờ Việt Nam (UTC+7) như client; mỗi hoạt động có thể có nhiều mốc "HH:MM,HH:MM".
import { LICH_MAC } from "./util.js";
const DAY = 86400000, OFFSET = 7 * 3600000;
const p2 = (n) => String(n).padStart(2, "0");

function mocGio(text) {
  const out = new Set();
  for (const raw of String(text || "").split(",")) {
    const s = raw.trim(), m = /^(\d{1,2})(?::(\d{1,2}))?$/.exec(s);
    if (!m) continue;
    const h = Number(m[1]), phut = m[2] === undefined ? 0 : Number(m[2]);
    if (!Number.isInteger(h) || !Number.isInteger(phut) || h > 23 || phut > 59) continue;
    out.add(h * 60 + phut);
  }
  return [...out].sort((a, b) => a - b);
}
function ngayTrongTuan(text) {
  if (!text) return null;
  const out = new Set();
  for (const raw of String(text).split(",")) {
    const s = raw.trim();
    if (!/^[0-6]$/.test(s)) return new Set();
    out.add(Number(s));
  }
  return out;
}
function mocKeTiep(now, phut, weekdays) {
  if (weekdays && weekdays.size === 0) return null;
  const vn = new Date(now + OFFSET);
  let at = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), Math.floor(phut / 60), phut % 60) - OFFSET;
  if (at < now) at += DAY;
  while (weekdays && !weekdays.has(new Date(at + OFFSET).getUTCDay())) at += DAY;
  return at;
}

export async function dsLich(env, now = Date.now()) {
  const gioVN = new Date(now + OFFSET);
  const ngay = gioVN.toISOString().slice(0, 10);
  let ds = [], source = "configured";
  try {
    const rows = await env.DB.prepare("SELECT id, ten, gio, bat, thu FROM lich_hd ORDER BY id").all();
    ds = rows.results || [];
  } catch { ds = []; source = "unavailable"; }
  if (!ds.length && source === "configured") { ds = LICH_MAC.map((m) => ({ id: m.id, ten: m.ten, gio: m.gio, bat: 1, thu: "" })); source = "default"; }
  const phutNay = gioVN.getUTCHours() * 60 + gioVN.getUTCMinutes();
  const dsOut = ds.map((r) => {
    const moc = mocGio(r.gio), weekdays = ngayTrongTuan(r.thu), gio = moc.map((x) => p2(Math.floor(x / 60)) + ":" + p2(x % 60));
    const starts = r.bat ? moc.map((x) => mocKeTiep(now, x, weekdays)).filter((x) => x != null) : [];
    const toi = starts.length ? Math.min(...starts) : null;
    const dang = r.bat && moc.some((x) => phutNay >= x && phutNay < x + 10) && (!weekdays || weekdays.has(gioVN.getUTCDay()));
    return { id: r.id, ten: r.ten, gio, gioText: gio.join(","), thu: r.thu ?? null, dai: r.dai ?? null,
      bat: !!r.bat, mo: !!r.bat, toi, dang, ...(r.bat ? {} : { lyDo: "tam-dung" }) };
  });
  // Version only changes when the schedule changes (not on the daily clock).
  const tcv = fnv(dsOut.map((x) => [x.id, x.ten, x.gioText, x.bat, x.thu, x.dai].join(":")).join("|"));
  return { ds: dsOut, source, ngay, phutNay, luc: now, t: now, tcv };
}
function fnv(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return "v" + h.toString(16).padStart(8, "0");
}
