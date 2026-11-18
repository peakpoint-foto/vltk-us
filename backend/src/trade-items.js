import { kichO } from './luoi.js';
import { nhanMon } from './tui.js';
import { duocChuyenNhuong, LOI_KHONG_CHUYEN_NHUONG } from './chuyen-nhuong.js';

// Replace an offer from authoritative bag/escrow snapshots, never client item data.
export function replaceOffer(hero, previous, requested) {
  if (!Array.isArray(requested)||requested.length>32) return {error:'Danh sách giao dịch không hợp lệ'};
  const bag=hero.bag||[],seen=new Set(),used=new Set(),next=[];
  let serial=Math.min(0,...previous.map(it=>Number(it.u)||0))-1;
  for(const entry of requested) {
    if(!entry || typeof entry!=='object' || Array.isArray(entry)) return {error:'Vật phẩm giao dịch không hợp lệ'};
    const u=Number(entry.u),x=Number(entry.x),y=Number(entry.y);
    if(!Number.isSafeInteger(u)||!u||seen.has(u)||!Number.isInteger(x)||!Number.isInteger(y)) return {error:'Vật phẩm hoặc vị trí giao dịch không hợp lệ'};
    seen.add(u);
    const escrow=previous.find(it=>it.u===u),inventory=bag.find(it=>it.u===u);
    if(escrow&&inventory) return {error:'Mã vật phẩm cũ bị trùng, hãy hủy giao dịch rồi thử lại'};
    const source=escrow||inventory;
    if(!source) return {error:'Không có vật phẩm trong hành trang hoặc giao dịch'};
    if(!source.k||!Number.isSafeInteger(Number(source.n))||Number(source.n)<1) return {error:'Dữ liệu vật phẩm giao dịch không hợp lệ'};
    if(!duocChuyenNhuong(source)) return {error:LOI_KHONG_CHUYEN_NHUONG};
    const [w,h]=kichO(source.k);
    if(x<0||y<0||x+w>8||y+h>4) return {error:'Vật phẩm nằm ngoài khung giao dịch'};
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++) {const cell=j*8+i;if(used.has(cell))return {error:'Vật phẩm giao dịch bị chồng ô'};used.add(cell);}
    next.push({...source,u:escrow?source.u:serial--,x,y});
  }
  // Apply only after the complete request has been validated.
  const updated={...hero,bag:bag.filter(it=>!seen.has(it.u))};
  for(const item of previous) if(!seen.has(item.u)&&!nhanMon(updated,item)) return {error:'Hành trang không đủ chỗ rút vật phẩm'};
  hero.bag=updated.bag;
  return {items:next};
}
