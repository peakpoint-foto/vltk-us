import STOCK from './cua-hang-nguon.json';
import SITES from './cua-hang-vi-tri.json';
const position=hero=>hero.srv?.vt&&Number(hero.srv.vt.t)>0?hero.srv.vt:(hero.viTri||{});
export function coCuaHangNguon(hero){return SITES.sites.some(s=>s.bai===Number(position(hero).z));}
export function cuaHangNguonGan(hero){
  const vt=position(hero);
  return SITES.sites.filter(s=>s.bai===Number(vt.z)&&Math.hypot(Number(vt.x)-s.x,Number(vt.y)-s.y)<=SITES.radius);
}
// Town preparation buys consumables only; equipment requires an explicit goods ID.
export function giaMuaChuanBi(hero,key){
  for(const site of cuaHangNguonGan(hero)){
    const item=STOCK.shops[site.shop]?.items.find(x=>x.k===key&&x.genre!==0);
    if(item)return giaMuaNguon(hero,site.shop,key,item.goods);
  }
  return {error:'NPC gần đây không bán vật phẩm này'};
}
export function timCuaHang(hero, shopId) {
  const sv=hero.srv?.vt,vt=sv&&Number(sv.t)>0?sv:(hero.viTri||{});
  return SITES.sites.find(s=>s.shop===shopId&&s.bai===Number(vt.z)&&Math.hypot(Number(vt.x)-s.x,Number(vt.y)-s.y)<=SITES.radius);
}
export function giaMuaNguon(hero, shopId, key, goodsId) {
  if (!Number.isSafeInteger(shopId) || !Object.hasOwn(STOCK.shops, shopId)) return {error:'Cửa hàng không hợp lệ'};
  if (shopId !== 99 && !Number.isSafeInteger(goodsId)) return {error:'Hãy chọn đúng mã hàng'};
  const item=STOCK.shops[shopId].items.find(x=>x.k===key&&(goodsId==null||x.goods===goodsId));
  if (!item) return {error:'Cửa hàng không bán món này'};
  if (!timCuaHang(hero, shopId)) return {error:'Phải đứng gần đúng cửa hàng để mua'};
  const received={k:item.k,n:1};
  if(item.genre===0){Object.assign(received,{s:item.series,d:[],...(item.base.some(([type])=>type===31)?{ben:item.durability}:{}),pcShop:{shop:shopId,goods:item.goods,equipment:true,noStack:true}});}
  else if(!item.stack)received.pcShop={shop:shopId,goods:item.goods,noStack:true};
  return {gia:item.gia,item:received};
}
