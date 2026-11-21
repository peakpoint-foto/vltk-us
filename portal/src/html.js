// Template HTML tự escape: mọi giá trị chèn vào html`...` đều được escape, trừ khi đã là Raw
// (kết quả của một html`...` khác hoặc raw()). Mảng được nối lại; null/undefined/false bị bỏ qua.
export class Raw {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}
export const raw = value => new Raw(String(value ?? ''));

export function esc(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
function part(value) {
  if (value == null || value === false || value === true) return '';
  if (value instanceof Raw) return value.value;
  if (Array.isArray(value)) return value.map(part).join('');
  return esc(value);
}
export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += part(values[i]) + strings[i + 1];
  return new Raw(out);
}

// Chỉ nhận đường dẫn nội bộ (/...) hoặc https://. Chặn javascript:, data:, //host và ký tự lạ.
export function safeUrl(value = '') {
  value = String(value || '').trim();
  if (!value || /["'<>\\\s]/.test(value)) return '';
  if (/^\/(?!\/)[^\s\\]*$/.test(value)) return value;
  try { const u = new URL(value); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
}

// Thời gian trong D1 lưu dạng UTC 'YYYY-MM-DD HH:MM:SS'.
export function toDate(value) {
  if (!value) return null;
  const d = new Date(String(value).includes('T') ? value : String(value).replace(' ', 'T') + 'Z');
  return Number.isNaN(d.getTime()) ? null : d;
}
const TZ = 'Asia/Ho_Chi_Minh';
export function date(value) {
  const d = toDate(value); return d ? new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d) : '';
}
export function dateTime(value) {
  const d = toDate(value); if (!d) return '';
  return new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
}
export function isoStamp(value) { const d = toDate(value); return d ? d.toISOString() : ''; }
export function sqlStamp(d = new Date()) { return d.toISOString().slice(0, 19).replace('T', ' '); }

export function slugify(text = '') {
  return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
export function ldScript(obj) {
  return raw(`<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`);
}
