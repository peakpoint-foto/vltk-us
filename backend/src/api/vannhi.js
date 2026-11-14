import VAN from '../van-nhi.json';
import THAI from '../thai-cong-cong.json';
import {json,loi} from '../util.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';

// User-approved web epilogue: close the letter story before combat/later tiers.
// Keep native numeric progress intact; this separate server-owned flag is final.
const endingStages=new Set([30,40,50]);
function webEnding(hero,thai,stage){
  if(hero.taskPc?.webXiepaiDone===1)return {
    lines:['Chuyện giao thư đã thu xếp xong. Đa tạ ngươi đã giúp chúng ta. Chúc ngươi thượng lộ bình an!'],action:null,
  };
  if(!endingStages.has(stage)||(thai&&stage===40))return null;
  return {lines:thai?[
    'Thư đã được chuyển đến nơi an toàn. Ta sẽ cùng Vân Nhi thu xếp phần việc còn lại.',
    'Ngươi đã giúp chúng ta đủ nhiều. Chuyến giao thư đến đây đã trọn vẹn, hãy yên tâm tiếp tục hành trình của mình.',
  ]:[
    'Ta đã nhận được tin của Thái Công Công. Nhờ ngươi chuyển thư, mọi việc đã có thể thu xếp ổn thỏa.',
    'Chuyến giao thư đến đây đã trọn vẹn. Đa tạ ngươi, chúc ngươi thượng lộ bình an!',
  ],action:'ketThuc'};
}

export async function vanNhi(c) {
  const body=(await c.request.json().catch(()=>null))||{};
  const slot=body.o??0;
  const action=body.viec||'ds';
  if(body.npc!=null&&!['van-nhi','thai-cong-cong'].includes(body.npc))return loi(400,'NPC không hợp lệ');
  const thai=body.npc==='thai-cong-cong';
  const DATA=thai?THAI:VAN;
  if(!Number.isInteger(slot)||slot<0||slot>2||!['ds','giaoThu','tiepTuc','ketThuc'].includes(action))return loi(400,'Đối thoại không hợp lệ');
  const raw=c.env.DB.raw;
  const row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();
  if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi');
  const hero=JSON.parse(row.data);
  if(Number(hero.srv?.vt?.z??hero.viTri?.z)!==DATA.map)return loi(409,thai?'Hãy tới Lâm An gặp Thái Công Công':'Hãy tới Chu Tiên trấn gặp Vân Nhi');
  const stage=Number(hero.taskPc?.[1003])||0;
  let message=null;
  if(action!=='ds'&&hero.taskPc?.webXiepaiDone===1)return loi(409,'Chuyến giao thư đã hoàn thành');
  if(action==='ketThuc'){
    if(body.buoc!==stage||webEnding(hero,thai,stage)?.action!=='ketThuc')return loi(409,'Bước nhiệm vụ đã thay đổi');
    hero.taskPc={...hero.taskPc,webXiepaiDone:1};
    message='Đã hoàn thành chuyến giao thư cho Vân Nhi và Thái Công Công.';
    await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));
  } else if(thai && action!=='ds') {
    const dialog=DATA.dialogs.find(d=>d.stage===stage);
    const callback=dialog?.next && DATA.callbacks[dialog.next];
    if(action!=='tiepTuc'||body.buoc!==stage||!callback)return loi(409,'Bước nhiệm vụ đã thay đổi');
    hero.taskPc={...hero.taskPc,1003:callback.after};
    message=callback.message;
    await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));
  } else if(action==='giaoThu') {
    if(stage!==10||body.buoc!==10)return loi(409,'Bước nhiệm vụ đã thay đổi');
    const item=(hero.bag||[]).find(it=>it.k===DATA.handoff.remove&&it.n>0);
    if(item) {
      item.n--;
      if(item.n===0)hero.bag.splice(hero.bag.indexOf(item),1);
    }
    hero.taskPc={...hero.taskPc,1003:DATA.handoff.after};
    await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));
  }
  if(!thai&&action==='tiepTuc')return loi(400,'Đối thoại không hợp lệ');
  const sex=hero.sex==='f'?1:0;
  const current=Number(hero.taskPc?.[1003])||0;
  const ending=webEnding(hero,thai,current);
  if(ending)return json({...ending,buoc:current,...(message?{msg:message}:{}),nv:{bag:hero.bag,taskPc:hero.taskPc}});
  const dialog=DATA.dialogs.find(d=>(thai||d.sex===sex)&&d.stage===current)||DATA.dialogs.find(d=>(thai||d.sex===sex)&&d.stage===0);
  return json({lines:dialog.lines,buoc:current,...(message?{msg:message}:{}),action:dialog.next?(thai?'tiepTuc':'giaoThu'):null,nv:{bag:hero.bag,taskPc:hero.taskPc}});
}
