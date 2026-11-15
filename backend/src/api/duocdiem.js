import {json,loi} from '../util.js';
import DATA from '../duoc-diem-nhiem-vu.json';
import {timCuaHang} from '../gia-mua-nguon.js';
import {nhanMon} from '../tui.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';
export async function duocDiem(c){
 const body=(await c.request.json().catch(()=>null))||{},slot=body.o??0,action=body.viec||'ds';
 if(!Number.isInteger(slot)||slot<0||slot>2||!['ds','muaXaHuong'].includes(action))return loi(400,'Đối thoại không hợp lệ');
 const raw=c.env.DB.raw,row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();
 if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi');
 const h=JSON.parse(row.data),site=timCuaHang(h,99);if(!site)return loi(409,'Hãy tới đúng dược điếm để đối thoại');
 const stage=Number(h.taskPc?.[DATA.task])||0;
 if(action==='muaXaHuong'){
  if(site.bai!==80||stage!==DATA.stage||body.buoc!==stage)return loi(409,'Bước nhiệm vụ đã thay đổi, hãy đối thoại lại');
  if((Number(h.gold)||0)<DATA.award.cost)return loi(409,DATA.failure);
  if(!nhanMon(h,{k:DATA.award.item,n:1}))return loi(409,'Hành trang không đủ chỗ nhận Xạ hương');
  h.gold-=DATA.award.cost;
  await chayNT(raw,activityWrite(raw,c.nd.id,slot,h,row));
 }
 const owned=(h.bag||[]).some(b=>b.k===DATA.award.item&&Number(b.n)>0),eligible=site.bai===80&&stage===DATA.stage&&!owned;
 const dialog=eligible?DATA.eligible:DATA.regular[site.bai];
 const options=dialog.options.filter(([,fn])=>fn==='yes'||fn==='L40_buy_yes').map(([label,fn])=>[label,fn==='yes'?'shop99':'muaXaHuong']);
 return json({ten:'Dược điếm',text:dialog.text,options,buoc:stage,nv:{bag:h.bag,gold:h.gold,taskPc:h.taskPc},...(action==='muaXaHuong'?{msg:DATA.award.message}:{})});
}
