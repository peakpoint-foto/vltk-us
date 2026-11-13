import STOCK from './cua-hang-nguon.json';
import SITES from './cua-hang-vi-tri.json';
export function giaMuaNguon(hero, shopId, key) {
  if (!Number.isSafeInteger(shopId) || !Object.hasOwn(STOCK.shops, shopId)) return {error:'Cửa hàng không hợp lệ'};
  const item=STOCK.shops[shopId].items.find(x=>x.k===key);
  if (!item) return {error:'Cửa hàng không bán món này'};
  const sv=hero.srv?.vt,vt=sv&&Number(sv.t)>0?sv:(hero.viTri||{});
  if (!SITES.sites.some(s=>s.shop===shopId&&s.bai===Number(vt.z)&&Math.hypot(Number(vt.x)-s.x,Number(vt.y)-s.y)<=SITES.radius)) return {error:'Phải đứng gần đúng cửa hàng để mua'};
  return {gia:item.gia};
}
