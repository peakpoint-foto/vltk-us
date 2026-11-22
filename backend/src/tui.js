// Túi đồ phía máy chủ — thêm món theo KHOÁ KHO ĐỒ CỦA CLIENT (ms:<số> vật phẩm Genre 6/1, qk:<số> Genre 4 …) để client hiển thị được
// (ItemDB.item(k) — assets/data/ky-tran-cac.json). Trước chuẩn hoá (11/2026) máy chủ ghi k = "srv:<số>": client Cloudflare không tra được
// (window.__p1items chỉ có ở chế độ máy chủ PC) nên món rơi không hiện. drops.json cũ ghi số trần = ms:<số>.
import { dat, chuanO, chongDuoc } from "./luoi.js";
import {itemData} from './item-data.js';

// Transfer a complete item between owners. Local u/x/y are never portable.
// Work on a copy so a full bag leaves both inventories unchanged.
export function nhanMon(hero, item) {
  const n = Number(item.n);
  if (!Number.isSafeInteger(n) || n <= 0 || !item.k) return false;
  const bag = structuredClone(Array.isArray(hero.bag) ? hero.bag : []);
  if (chuanO(bag) > 0) return false;
  const attrs = it => itemData(it,true);
  const data = attrs(item), identity = JSON.stringify(data);
  let left = n;
  if (chongDuoc(item)) for (const existing of bag) {
    if (!chongDuoc(existing) || JSON.stringify(attrs(existing)) !== identity) continue;
    const count = Number(existing.n);
    if (!Number.isSafeInteger(count) || count <= 0) return false;
    const take = Math.min(left, Math.max(0, 99 - count));
    existing.n = count + take; left -= take;
    if (!left) break;
  }
  while (left > 0) {
    const take = chongDuoc(item) ? Math.min(99, left) : 1;
    const received = { ...structuredClone(data), u: uMoi({ ...hero, bag }), n: take };
    hero.uMax = Math.max(Number(hero.uMax) || 0, received.u);
    if (!dat(bag, received)) return false;
    left -= take;
  }
  hero.bag = bag;
  return true;
}
export const khoaMon = (x) => (typeof x === "string" ? x : "ms:" + (Number(x) | 0));
// mã món u duy nhất trong nhân vật (túi + trang bị); từ 1.000.000 để không đụng các u cũ (= mã vật phẩm)
export function uMoi(hero) {
  let m = Math.max(999999, Number(hero.uMax) || 0);
  const quet = (ds) => { for (const b of Array.isArray(ds) ? ds : []) if (b && Number(b.u) > m) m = Number(b.u); };
  quet(hero.bag); quet(hero.ruong); quet(hero.tuiTM);
  for (const r of Array.isArray(hero.ruongPhu) ? hero.ruongPhu : []) quet(r);
  quet(Object.values(hero.equip && typeof hero.equip === "object" ? hero.equip : {}));
  hero.uMax = m + 1;
  return m + 1;
}
// cộng n món khoá k vào túi (chồng theo khoá); trả về món trong túi
export function themMon(hero, k, n = 1) {
  const bag = Array.isArray(hero.bag) ? hero.bag : (hero.bag = []);
  k = khoaMon(k);
  const co = bag.find((b) => b && b.k === k);
  if (co) { co.n = (Number(co.n) || 0) + n; return co; }
  const mon = { u: uMoi(hero), n, k };
  if (!dat(bag, mon)) bag.push(mon);   // hết chỗ: vẫn giữ (không mất đồ đã cấp) nhưng chưa có ô — doVat/chuanO từ chối thao tác kế tiếp tới khi dọn túi
  return mon;
}

// trang bị rơi (vòng 6b): mỗi món MỘT ô — không chồng theo khoá vì dòng xanh khác nhau
// d = [[khoá thuộc tính client, số], …] (itemdb.js: dòng 1,3,5 tiền tố; 2,4,6 hậu tố), m = cấp quái
export function themMonRieng(hero, k, d, m) {
  const bag = Array.isArray(hero.bag) ? hero.bag : (hero.bag = []);
  const mon = { u: uMoi(hero), n: 1, k: khoaMon(k) };
  if (Array.isArray(d) && d.length) mon.d = d;
  if (m) mon.m = m;
  if (!dat(bag, mon)) bag.push(mon);
  return mon;
}
