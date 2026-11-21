// /api/tan-thu: Thần Tiên Tỷ Tỷ phát túi hỗ trợ tân thủ một lần cho mỗi nhân vật.
// { o, viec: "mo" } -> các loại vũ khí được chọn | { o, viec: "nhan", vk } -> nhận.
import {SO_O,json,loi} from '../util.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';
import {nhanMon} from '../tui.js';
import {TAN_THU_ZONE,TIEN_THAO_LO,VU_KHI,loaiChoPhai,taoVuKhiTanThu} from '../tan-thu.js';
import {TUI_HOI} from '../tui-hoi.js';
import {THAN_HANH} from '../than-hanh.js';

const phaiCua=h=>{const n=Number(h.lastFaction??h.fac);return Number.isInteger(n)?n:-1;};
export async function tanThu(c){
  const body=(await c.request.json().catch(()=>null))||{},slot=body.o??0;
  if(!Number.isInteger(slot)||slot<0||slot>=SO_O)return loi(400,'Ô nhân vật không hợp lệ');
  const raw=c.env.DB.raw,row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=?').bind(c.nd.id,slot).first();
  if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi');
  const hero=JSON.parse(row.data),srv=hero.srv&&typeof hero.srv==='object'?hero.srv:(hero.srv={});
  const zone=Number(hero.srv?.vt?.z??hero.viTri?.z);
  if(zone!==TAN_THU_ZONE)return loi(409,'Hãy tới Ba Lăng huyện gặp Thần Tiên Tỷ Tỷ','sai-ban-do');
  const loai=loaiChoPhai(phaiCua(hero)),viec=body.viec||'mo';
  const view={da:!!srv.tanThu,da2:!!srv.tanThu2,vuKhi:loai.map(id=>({id,ten:VU_KHI[id][2]}))};
  if(viec==='mo')return json(view);
  if(viec==='nhan2'){ // phần 2 (17/11/2026): Túi hồi + Thần Hành Phù, cờ riêng — nhân vật cũ đã nhận phần 1 vẫn nhận được
    if(srv.tanThu2)return loi(409,'Đại hiệp đã nhận Túi hồi và Thần Hành Phù rồi','da-nhan');
    const bagCu2=structuredClone(Array.isArray(hero.bag)?hero.bag:[]);
    if(!nhanMon(hero,{k:TUI_HOI.khoa,n:1})||!nhanMon(hero,{k:THAN_HANH.khoa,n:1})){hero.bag=bagCu2;return loi(409,'Hành trang không đủ chỗ trống','het-o');}
    srv.tanThu2=1;
    try{await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));}
    catch{return loi(409,'Dữ liệu nhân vật đã thay đổi — thử lại','xung-dot');}
    return json({...view,da2:true,nv:hero,msg:'Nhận Túi hồi tân thủ và Thần Hành Phù'});
  }
  if(viec!=='nhan')return loi(400,'Việc chưa hỗ trợ');
  if(srv.tanThu&&srv.tanThu2)return loi(409,'Đại hiệp đã nhận túi hỗ trợ rồi','da-nhan');
  const bagCu=structuredClone(Array.isArray(hero.bag)?hero.bag:[]),them=srv.tanThu2?[]:[{k:TUI_HOI.khoa,n:1},{k:THAN_HANH.khoa,n:1}]; // tanThu2: đã nhận Túi hồi + Thần Hành Phù qua nhan2 — không cấp trùng
  if(srv.tanThu){ // đã nhận vũ khí + Tiên Thảo Lộ ở bản cũ: nhận bù đúng một lần hai món còn lại
    if(!them.every(item=>nhanMon(hero,item))){hero.bag=bagCu;return loi(409,'Hành trang không đủ chỗ trống','het-o');}
    srv.tanThu2=1;
    try{await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));}catch{return loi(409,'Dữ liệu nhân vật đã thay đổi — thử lại','xung-dot');}
    return json({...view,da:true,bu:false,nv:hero,msg:'Nhận bù: Tân Thủ Đan và Thần Hành Phù'});
  }
  if(typeof body.vk!=='string'||!loai.includes(body.vk))return loi(400,'Loại vũ khí không hợp lệ với môn phái','sai-vu-khi');
  const weapon=taoVuKhiTanThu(body.vk,Number(hero.series));
  if(!weapon||!nhanMon(hero,weapon)||!nhanMon(hero,{...TIEN_THAO_LO})||!them.every(item=>nhanMon(hero,item))){hero.bag=bagCu;return loi(409,'Hành trang không đủ chỗ trống','het-o');}
  srv.tanThu=1;srv.tanThu2=1;
  try{await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));}
  catch{return loi(409,'Dữ liệu nhân vật đã thay đổi — thử lại','xung-dot');}
  return json({...view,da:true,nv:hero,msg:`Nhận túi hỗ trợ tân thủ: ${VU_KHI[body.vk][2]} cấp 1, ${TIEN_THAO_LO.n} Tiên Thảo Lộ, Tân Thủ Đan và Thần Hành Phù`});
}
