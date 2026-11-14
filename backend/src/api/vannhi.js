import DATA from '../van-nhi.json';
import {json,loi} from '../util.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';

export async function vanNhi(c) {
  const body=(await c.request.json().catch(()=>null))||{};
  const slot=body.o??0;
  const action=body.viec||'ds';
  if(!Number.isInteger(slot)||slot<0||slot>2||!['ds','giaoThu'].includes(action))return loi(400,'Đối thoại không hợp lệ');
  const raw=c.env.DB.raw;
  const row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();
  if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi');
  const hero=JSON.parse(row.data);
  if(Number(hero.srv?.vt?.z??hero.viTri?.z)!==DATA.map)return loi(409,'Hãy tới Chu Tiên trấn gặp Vân Nhi');
  const stage=Number(hero.taskPc?.[1003])||0;
  if(action==='giaoThu') {
    if(stage!==10||body.buoc!==10)return loi(409,'Bước nhiệm vụ đã thay đổi');
    const item=(hero.bag||[]).find(it=>it.k===DATA.handoff.remove&&it.n>0);
    if(item) {
      item.n--;
      if(item.n===0)hero.bag.splice(hero.bag.indexOf(item),1);
    }
    hero.taskPc={...hero.taskPc,1003:DATA.handoff.after};
    await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));
  }
  const sex=hero.sex==='f'?1:0;
  const current=Number(hero.taskPc?.[1003])||0;
  const dialog=DATA.dialogs.find(d=>d.sex===sex&&d.stage===current)||DATA.dialogs.find(d=>d.sex===sex&&d.stage===0);
  return json({lines:dialog.lines,buoc:current,action:dialog.next?'giaoThu':null,nv:{bag:hero.bag,taskPc:hero.taskPc}});
}
