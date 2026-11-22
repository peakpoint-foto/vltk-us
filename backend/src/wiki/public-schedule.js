import { LICH_MAC } from "../util.js";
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
export async function readSchedule(env, now = Date.now()) {
  const result = { serverTime: new Date(now).toISOString(), timezone: "Asia/Ho_Chi_Minh", source: "configured", items: [] };
  let rows;
  try {
    const response = await env.DB.prepare("SELECT id, ten, gio, bat, thu FROM lich_hd ORDER BY id").all();
    if (!Array.isArray(response.results)) throw new Error("Invalid schedule response");
    rows = response.results;
  } catch { return { ...result, source: "unavailable" }; }
  if (!rows.length) { rows = LICH_MAC.map((row) => ({ ...row, bat: 1, thu: "" })); result.source = "default"; }
  result.items = rows.map((row) => {
    const times = mocGio(row.gio), weekdays = ngayTrongTuan(row.thu), enabled = Number(row.bat) === 1;
    const starts = enabled ? times.map((x) => mocKeTiep(now, x, weekdays)).filter((x) => x != null) : [];
    return {
      id: row.id,
      name: String(row.ten || ""),
      hours: times.map((x) => p2(Math.floor(x / 60)) + ":" + p2(x % 60)).join(","),
      enabled,
      nextStart: starts.length ? new Date(Math.min(...starts)).toISOString() : null,
      guideUrl: "/huong-dan/",
    };
  });
  return result;
}
export function toPublicSchedule(schedule) {
  return { serverTime: schedule.serverTime, timezone: schedule.timezone, source: schedule.source, items: schedule.items.map(({ id, name, hours, enabled, nextStart, guideUrl }) => ({ id, name, hours, enabled, nextStart, guideUrl })) };
}
