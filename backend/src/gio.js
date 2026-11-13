// Ngày giờ theo múi giờ Việt Nam (UTC+7) — máy chủ tự tính, không tin giờ client.
export const ymdVN = (t = Date.now()) => { const d = new Date(t + 7 * 3600e3); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
export const gioVN = (t = Date.now()) => new Date(t + 7 * 3600e3).getUTCHours();
// số ngày giữa hai ymd (b - a), dùng cho "ngày liền kề"
export const soNgay = (a, b) => Math.round((Date.UTC(Math.floor(b / 10000), Math.floor(b / 100) % 100 - 1, b % 100) - Date.UTC(Math.floor(a / 10000), Math.floor(a / 100) % 100 - 1, a % 100)) / 86400e3);
export const hms = (s) => { s = Math.max(0, Math.floor(s)); return { g: Math.floor(s / 3600), p: Math.floor((s % 3600) / 60), gi: s % 60 }; };
