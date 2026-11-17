import {SO_O,json,loi} from '../util.js';
import CATALOG from '../travel-catalog.json';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';
import {savedMovementPosition} from '../movement-anchor.js';
import {serverTransfer} from '../server-transfer.js';
import {beginMovementIntent,commitMovementIntent} from '../movement-intent.js';
import {drinkSnapshot} from '../drink-stream.js';
import {validQcSpawn} from '../quai-chung-spawn.js';
import {movementTerrain} from '../movement-terrain.js';
import {qcZoneEnabled} from '../quai-chung-rules.js';
import {pld} from './pld.js';
import {revive} from './revive.js';
import {recoverActivity} from './activity-recover.js';
import {vuotAi} from './vuotai.js';
import {viemDe} from './viemde.js';
import TK from '../tong-kim.json';
import PH from '../phong-hoa.json';
import {activityZone} from '../activity-exit.js';
import {THAN_HANH} from '../than-hanh.js';

const town=entry=>entry&&['thành','thôn'].includes(entry.kind);
const farm=entry=>entry&&['chính','phụ'].includes(entry.kind);
const nearProvider=(position,service)=>CATALOG.zones[position.z]?.providers.some(n=>n.services.includes(service)&&Math.hypot(position.x-n.x,2*(position.y-n.y))<=80);
const canonical=(hero,row)=>({nv:hero,drinks:drinkSnapshot(hero,row.id),character:{cid:row.id,ver:row.ver,epoch:hero.srv?.travelEpoch??0}});
function reply(hero,row,ticket,replay){
  const position=savedMovementPosition(hero);
  return json({...canonical(hero,row),
    travel:{cid:row.id,stream:ticket.stream,seq:ticket.seq,replay},di:{z:position.z,at:[position.x,position.y]}});
}
export async function travel(c){
  const body=await c.request.json().catch(()=>({}));
  if(!body||typeof body!=='object'||Array.isArray(body))return loi(400,'Yêu cầu chuyển bãi không hợp lệ');
  if(body.kind==='ferry')return pld(c,body);
  if(['revive','revive-info','activity-exit'].includes(body.kind))return revive(c,body);
  if(body.kind==='activity-recover')return recoverActivity(c,body);
  if(body.kind==='activity-enter'){
    if(!['va','vd'].includes(body.activity))return loi(400,'Hoạt động không hợp lệ');
    return (body.activity==='va'?vuotAi:viemDe)(c,{...body,viec:'vao'});
  }
  const slot=body.o??0,kind=body.kind;
  if(!Number.isInteger(slot)||slot<0||slot>=SO_O||!['farm','town','return','phu','signup','thanhanh'].includes(kind))return loi(400,'Yêu cầu chuyển bãi không hợp lệ');
  if(['farm','town','phu','thanhanh'].includes(kind)&&(!Number.isSafeInteger(body.z)||body.z<=0))return loi(400,'Bãi đến không hợp lệ');
  if(['phu','thanhanh'].includes(kind)&&(!Number.isSafeInteger(body.u)||body.u<=0))return loi(400,'Vật phẩm không hợp lệ');
  if(kind==='signup'&&body.phe!==0&&body.phe!==1)return loi(400,'Phe không hợp lệ');
  if(body.c!==undefined&&body.c!==0&&body.c!==1)return loi(400,'Bản quái không hợp lệ');
  const raw=c.env.DB.raw,row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();
  if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');
  const hero=JSON.parse(row.data),origin=savedMovementPosition(hero);
  const deny=(status,message,ma)=>json({...canonical(JSON.parse(row.data),row),loi:message,...(ma?{ma}:{})},status);
  if(!origin)return loi(409,'Hãy vào lại nhân vật để khôi phục vị trí');
  const fingerprint=JSON.stringify([kind,body.z??null,body.u??null,body.phe??null,body.c??0,body.intent?.from,body.intent?.epoch]);
  const ticket=beginMovementIntent(hero,row.id,body.intent,fingerprint);
  if(!ticket.ok)return deny(409,'Yêu cầu chuyển bãi đã cũ hoặc không đúng thứ tự',ticket.reason);
  // A replay acknowledges the old action but reconciles to today's committed
  // position, never to the old receipt's destination after another transfer.
  if(ticket.replay)return reply(hero,row,ticket,true);
  const hp=hero.srv?.mau?.hp;
  if(hero.srv?.chet||(hp!=null&&Number.isFinite(Number(hp))&&Number(hp)<=0))return deny(403,'Nhân vật trọng thương không thể chuyển bãi');
  let destination,shared=body.c===1;
  if(kind==='thanhanh'){
    // Thần Hành Phù (server1 item/ib/shenxingfu.lua): không hết hạn, không trừ phù; đi thành/thôn hoặc bãi luyện công từ bất cứ đâu trừ khu cấm
    if(!THAN_HANH.duocDung(origin.z,hero.lvl,{tk:TK.bai,ph:PH.bai,hoatDong:activityZone}))return deny(403,'Hiện tại ngươi không thể sử dụng thần hành phù!');
    const entry=CATALOG.zones[body.z];
    if(!entry||!(town(entry)||farm(entry))||body.z===CATALOG.signup.z||body.z===origin.z)return deny(403,'Thần Hành Phù không đưa tới được nơi này');
    const item=hero.bag?.find(item=>item?.u===body.u&&Number.isSafeInteger(item.n)&&item.n>0&&item.k===THAN_HANH.khoa);
    if(!item)return deny(403,'Không có Thần Hành Phù trong túi');
    destination={z:body.z,at:entry.at};
  }else if(kind==='phu'){
    if(!farm(CATALOG.zones[origin.z])||!town(CATALOG.zones[body.z])||body.z===CATALOG.signup.z)return deny(403,'Không thể dùng Thổ Địa Phù ở đây');
    if(!validQcSpawn(movementTerrain(origin.z),origin.x,origin.y))return deny(403,'Vị trí trở lại chưa hợp lệ — hãy vào lại nhân vật');
    const item=hero.bag?.find(item=>item?.u===body.u&&Number.isSafeInteger(item.n)&&item.n>0&&String(item.k).startsWith('townportal:'));
    if(!item)return deny(403,'Không có Thổ Địa Phù trong túi');
    hero.srv.portal={cid:row.id,z:origin.z,x:origin.x,y:origin.y,...(origin.c===1&&qcZoneEnabled(origin.z)?{c:1}:{})};
    item.n--;if(!item.n)hero.bag.splice(hero.bag.indexOf(item),1);
    destination={z:body.z,at:CATALOG.zones[body.z].at};shared=false;
  }else{
    const service=kind==='town'?'StationFun':kind==='return'?'TownPortalFun':'WayPointFun';
    if(!nearProvider(origin,service))return deny(403,'Hãy đến gần Xa phu');
    if(kind==='return'){
      const point=hero.srv.portal;
      if(!point||point.cid!==row.id||!farm(CATALOG.zones[point.z])||!validQcSpawn(movementTerrain(point.z),point.x,point.y))return deny(403,'Chưa có địa điểm cũ hợp lệ để trở lại');
      destination={z:point.z,at:[point.x,point.y]};shared=point.c===1;delete hero.srv.portal;
    }else if(kind==='signup'){
      destination={z:CATALOG.signup.z,at:CATALOG.signup.at[body.phe]};shared=false;
    }else{
      const entry=CATALOG.zones[body.z];
      if(kind==='farm'?!farm(entry):!town(entry)||body.z===CATALOG.signup.z||body.z===origin.z)return deny(403,'Xa phu không đi đến bãi này');
      destination={z:body.z,at:entry.at};
    }
  }
  if((Number(hero.lvl)||1)<CATALOG.zones[destination.z].minLevel)return deny(403,'Chưa đủ cấp vào bãi');
  if(shared&&!qcZoneEnabled(destination.z))return deny(403,'Bãi này không có bản quái chung');
  const di=serverTransfer(hero,destination.z,...destination.at);
  if(shared){hero.viTri.c=1;hero.srv.vt.c=1;}else{delete hero.viTri.c;delete hero.srv.vt.c;}
  commitMovementIntent(hero,ticket,di);
  await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));
  return reply(hero,{...row,ver:row.ver+1},ticket,false);
}
