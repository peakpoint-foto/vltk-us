// LƯỚI Ô của túi / rương — máy chủ giữ vị trí từng món (x, y) như server PC. Lưới 6 cột × 10 hàng; mỗi món chiếm w × h ô
// (kích thước lấy từ bảng client: backend/src/o-vat-pham.json ← tools/chuan-hoa/o-vat-pham.mjs).
// Trước đây máy chủ không biết vị trí nên món máy chủ cấp (mua, rơi) không có x, y ⇒ client không vẽ được, còn kéo-thả trong túi
// (act "dat") bị hiểu nhầm là "vứt xuống đất".
import OVP from "./o-vat-pham.json";
import {stackIdentity} from './item-data.js';

export const W = 6, H = 10;
export const kichO = (k) => {
  k = String(k || "");
  if (k.startsWith("srv:")) { const n = k.slice(4); return OVP["ms:" + n] || OVP["qk:" + n] || [1, 1]; }
  return OVP[k] || [1, 1];
};
// món có thể chồng (thuốc, phù, vật phẩm thường): không có dòng xanh `d` và không có cấp `m`
export const chongDuoc = (it) => !!it && !it.pcShop?.noStack && !(Array.isArray(it.d) && it.d.length) && !it.m;
const hopLe = (it) => Number.isInteger(it.x) && Number.isInteger(it.y) && it.x >= 0 && it.y >= 0;

// bản đồ ô đã chiếm; `bo` = các món bỏ qua (đang di chuyển)
function luoiChiem(list, bo) {
  const g = new Uint8Array(W * H);
  for (const b of list) {
    if (!b || (bo && bo.has(b)) || !hopLe(b)) continue;
    const [w, h] = kichO(b.k);
    for (let y = b.y; y < b.y + h && y < H; y++) for (let x = b.x; x < b.x + w && x < W; x++) g[y * W + x] = 1;
  }
  return g;
}
const vua = (g, x, y, w, h) => {
  if (x < 0 || y < 0 || x + w > W || y + h > H) return false;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j * W + i]) return false;
  return true;
};
const timCho = (g, w, h) => {
  for (let y = 0; y + h <= H; y++) for (let x = 0; x + w <= W; x++) if (vua(g, x, y, w, h)) return [x, y];
  return null;
};
const danh = (g, x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) g[j * W + i] = 1; };

// đặt `it` vào `list` ở ô (x, y) nếu cho (số nguyên) và trống, nếu không thì ô trống đầu tiên. Trả về true/false (không đổi list khi false).
// `it` đã nằm trong list (đang di chuyển) thì truyền `dangDoi = true`.
export function dat(list, it, x, y, dangDoi) {
  const g = luoiChiem(list, dangDoi ? new Set([it]) : null), [w, h] = kichO(it.k);
  let p = null;
  if (x != null && y != null) { x = Number(x); y = Number(y); if (Number.isInteger(x) && Number.isInteger(y) && vua(g, x, y, w, h)) p = [x, y]; else return false; }
  else p = timCho(g, w, h);
  if (!p) return false;
  it.x = p[0]; it.y = p[1];
  if (!dangDoi) list.push(it);
  return true;
}
export const conCho = (list, k) => !!timCho(luoiChiem(list), ...kichO(k));

// món chưa có chỗ hợp lệ (thiếu x, y, ra ngoài lưới, chồng nhau) → xếp vào ô trống. Trả về số món KHÔNG còn chỗ (vẫn giữ trong list, không có x, y).
export function chuanO(list) {
  const g = new Uint8Array(W * H), cho = [];
  for (const b of list) {
    if (!b) continue;
    const [w, h] = kichO(b.k);
    if (hopLe(b) && vua(g, b.x, b.y, w, h)) danh(g, b.x, b.y, w, h);
    else { delete b.x; delete b.y; cho.push(b); }
  }
  let het = 0;
  for (const b of cho) {
    const [w, h] = kichO(b.k), p = timCho(g, w, h);
    if (p) { b.x = p[0]; b.y = p[1]; danh(g, p[0], p[1], w, h); } else het++;
  }
  return het;
}

// gộp các chồng cùng loại (≤ 99) rồi xếp gọn theo loại → mã món (nhóm trước, khoá sau). Món không vừa lưới giữ nguyên chỗ cũ.
export function xepLai(list) {
  if(list.some(b=>b&&(!Number.isSafeInteger(Number(b.n))||Number(b.n)<=0)))return -1;
  const gop = new Map(), kq = [];
  for (const b of list) {
    if (!b) continue;
    b.n=Number(b.n);
    if (chongDuoc(b) && (Number(b.n) || 0) > 0) {
      const key=stackIdentity(b),o = gop.get(key);
      if (o && o.n < 99) { const them = Math.min(99 - o.n, b.n); o.n += them; b.n -= them; if (b.n > 0) { kq.push(b); gop.set(key, b); } continue; }
      gop.set(key, b);
    }
    kq.push(b);
  }
  const con = kq.filter((b) => (Number(b.n) || 0) > 0);
  const cmp = (a, b) => { const [aw, ah] = kichO(a.k), [bw, bh] = kichO(b.k); return bw * bh - aw * ah || String(a.k).localeCompare(String(b.k)) || a.u - b.u; };
  con.sort(cmp);
  const g = new Uint8Array(W * H), kham = [];
  for (const b of con) {
    const [w, h] = kichO(b.k), p = timCho(g, w, h);
    if (p) { b.x = p[0]; b.y = p[1]; danh(g, p[0], p[1], w, h); } else { delete b.x; delete b.y; kham.push(b); }
  }
  list.length = 0;
  list.push(...con);
  return kham.length;
}
