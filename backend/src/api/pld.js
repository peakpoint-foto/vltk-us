// Phong Lăng Độ: resources, trip, position, epoch and receipt share one CAS.
import {SO_O,json,loi} from '../util.js';
import {GH} from '../gioihan.js';
import PLD from '../phong-lang-do.json';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';
import {serverTransfer} from '../server-transfer.js';
import {savedMovementPosition} from '../movement-anchor.js';
import {beginMovementIntent,commitMovementIntent} from '../movement-intent.js';
import {drinkSnapshot,validDrinkStream} from '../drink-stream.js';

const mutations=new Set(['di','ve','cap','huy','chet','recover']);
const boat=z=>Number.isInteger(z)&&z>=337&&z<=339;
const validTrip=p=>p&&Number.isSafeInteger(p.bd)&&p.bd>0&&Number.isInteger(p.ben)&&p.ben>=0&&p.ben<3;
const near=(position,point)=>!!position&&Array.isArray(point)&&Math.hypot(position.x-point[0],2*(position.y-point[1]))<=GH.pld.gan;
async function tripToken(p){
  if(!p)return null;
  if(validDrinkStream(p.id))return p.id;
  const bytes=new TextEncoder().encode(JSON.stringify([p.id??null,p.bd??null,p.ben??null]));
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return 'legacy:'+Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('');
}
const frame=(hero,row)=>({nv:hero,drinks:drinkSnapshot(hero,row.id),character:{cid:row.id,ver:row.ver,epoch:hero.srv?.travelEpoch??0}});
function schedule(hero){
  const p=hero.pld;if(!validTrip(p))return null;const g=GH.pld;
  return {gio:Date.now(),chuyen:p.bd,ben:p.ben,baoDanh:g.baoDanh,capBo:g.capBo,dotThuyTac:g.dotThuyTac.slice(),dauLinh:g.dauLinh.slice(),thuyTac:g.thuyTac,songToiDa:g.songToiDa};
}
export async function pld(c,parsedBody){
  const body=parsedBody===undefined?await c.request.json().catch(()=>({})):parsedBody;
  if(!body||typeof body!=='object'||Array.isArray(body))return loi(400,'Yêu cầu Thuyền phu không hợp lệ');
  const slot=body.o??0,viec=body.viec??'mo';
  if(!Number.isInteger(slot)||slot<0||slot>=SO_O)return loi(400,'Ô nhân vật 0..2');
  if(!mutations.has(viec)&&viec!=='mo'&&viec!=='lich')return loi(400,'Việc Thuyền phu không hợp lệ');
  const raw=c.env.DB.raw,row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();
  if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');
  const hero=JSON.parse(row.data),position=savedMovementPosition(hero),p=hero.pld??null,token=await tripToken(p),g=GH.pld;
  const onBoat=validTrip(p)&&position?.z===337+p.ben,paidShore=validTrip(p)&&position?.z===PLD.nam&&near(position,PLD.ben.nam[p.ben]);
  let ticket=null,saved=false,moved=false;
  const deny=(status,message,ma)=>json({...frame(JSON.parse(row.data),row),trip:token,loi:message,...(ma?{ma}:{})},status);
  const respond=async(payload={})=>{
    const current=savedMovementPosition(hero),currentToken=await tripToken(hero.pld),lich=schedule(hero);
    const effect=ticket?.replay?ticket.result:{moved,epoch:hero.srv?.travelEpoch??0};
    return json({...payload,...frame(hero,{...row,ver:row.ver+(saved?1:0)}),trip:currentToken,...(lich?{lich:{...lich,trip:currentToken}}:{}),
      ...(ticket?{travel:{kind:'ferry',cid:row.id,stream:ticket.stream,seq:ticket.seq,replay:ticket.replay,moved:effect.moved,effectEpoch:effect.epoch},di:{z:current.z,at:[current.x,current.y]}}:{})});
  };
  const save=async()=>{
    const current=savedMovementPosition(hero);commitMovementIntent(hero,ticket,{z:current.z,at:[current.x,current.y],moved,epoch:hero.srv?.travelEpoch??0});
    await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));saved=true;
  };
  const transfer=(zone,point)=>{serverTransfer(hero,zone,...point);moved=true;};
  if(!position)return deny(409,'Hãy vào lại nhân vật để khôi phục vị trí','chua-co-vi-tri');
  if(mutations.has(viec)){
    const fingerprint=JSON.stringify(['ferry',viec,body.ben??null,body.trip??null,body.intent?.from,body.intent?.epoch]);
    ticket=beginMovementIntent(hero,row.id,body.intent,fingerprint);
    if(!ticket.ok)return deny(409,'Yêu cầu chuyến thuyền đã cũ hoặc không đúng thứ tự',ticket.reason);
    if(ticket.replay){
      if(typeof ticket.result.moved!=='boolean'||!Number.isSafeInteger(ticket.result.epoch)||ticket.result.epoch<0)return deny(409,'Xác nhận chuyến thuyền không hợp lệ','invalid-receipt');
      return respond({talk:['Đã xác nhận yêu cầu chuyến thuyền trước.']});
    }
    if(body.trip!==token)return deny(409,'Chuyến thuyền đã thay đổi — hãy mở lại Thuyền phu','chuyen-da-thay-doi');
  }
  const hp=hero.srv?.mau?.hp,dead=!!hero.srv?.chet||(hp!=null&&Number.isFinite(Number(hp))&&Number(hp)<=0);
  if(viec==='lich'||viec==='mo'){
    if(paidShore||boat(position.z)&&!onBoat)return respond({recover:{viec:'recover',trip:token},talk:['Cần xác nhận khôi phục vị trí chuyến thuyền.']});
    if(viec==='lich'){
      if(!onBoat)return deny(409,'Không ở đúng chuyến thuyền','khong-o-thuyen');
      return respond({talk:[]});
    }
    if(p){
      if(!onBoat)return respond({say:{text:'Trạng thái chuyến cũ không khớp vị trí hiện tại.',opts:[['Xóa trạng thái chuyến cũ','huy'],['Thôi',null]]},talk:['Xóa vé cũ không thay đổi vị trí hiện tại.']});
      const minute=Math.floor((Date.now()-p.bd)/60000);
      return respond({talk:[`Đang trên thuyền (phút ${minute}/${g.capBo}). Đầu lĩnh ở phút ${g.dauLinh.join(', ')}.`],say:{text:'Thuyền đang ra khơi. Ngươi muốn làm gì?',opts:[['Bỏ chuyến, về bờ Nam','huy'],['Thôi',null]]}});
    }
    if(position.z!==PLD.nam&&position.z!==PLD.bac)return deny(409,'Thuyền phu chỉ ở bờ Nam/bờ Bắc Phong Lăng Độ','sai-bai');
    const north=position.z===PLD.bac,piers=north?PLD.ben.bac:PLD.ben.nam;
    if(!piers.some(point=>near(position,point)))return deny(409,'Hãy đứng gần bến Thuyền phu','xa-ben');
    return respond({phi:g.gia,say:{text:north?`Về bờ Nam mất ${g.gia.toLocaleString('vi-VN')} lượng.`:`Lên thuyền mất ${g.gia.toLocaleString('vi-VN')} lượng.`,opts:piers.map((_,ben)=>[north?`Về bến ${ben+1}`:`Lên thuyền bến ${ben+1}`,north?'ve':'di',ben]).concat([['Thôi',null]])},talk:[]});
  }
  if(viec==='recover'){
    if(paidShore&&!dead){transfer(337+p.ben,PLD.thuyen[0]);await save();return respond({talk:['Đã khôi phục chuyến đã trả phí, không thu vé lại.']});}
    if(boat(position.z)&&!onBoat){delete hero.pld;transfer(PLD.nam,PLD.ben.nam[position.z-337]);await save();return respond({talk:['Đã đưa ngươi khỏi thuyền không còn chuyến hợp lệ.']});}
    if(onBoat){await save();return respond({talk:[]});}
    return deny(409,'Không có chuyến cần khôi phục','khong-o-thuyen');
  }
  if(viec==='cap'){
    if(!onBoat)return deny(409,'Không ở đúng chuyến thuyền','khong-o-thuyen');
    const elapsed=(Date.now()-p.bd)/60000;
    if(elapsed<g.capBo){await save();return respond({talk:[`Thuyền còn ${Math.max(0,Math.ceil(g.capBo-elapsed))} phút nữa mới tới bờ Bắc.`]});}
    delete hero.pld;transfer(PLD.bac,PLD.doBo[p.ben]);await save();return respond({talk:['Đã tới bờ Bắc Phong Lăng Độ.'],tin:['Phong Lăng Độ: cập bờ Bắc']});
  }
  if(viec==='huy'||viec==='chet'){
    if(!p&&!boat(position.z))return deny(409,'Không ở trên thuyền','khong-o-thuyen');
    delete hero.pld;if(boat(position.z))transfer(PLD.nam,PLD.ben.nam[position.z-337]);
    await save();return respond({talk:[moved?(viec==='chet'?'Thuyền phu vớt ngươi về bờ Nam.':'Đã bỏ chuyến thuyền, quay về bờ Nam.'):'Đã bỏ trạng thái chuyến cũ; vị trí hiện tại được giữ nguyên.']});
  }
  if(dead)return deny(409,'Nhân vật đang trọng thương, không thể lên thuyền','dang-trong-thuong');
  if(p)return deny(409,'Đang trên thuyền, không lên thuyền khác được','dang-di-thuyen');
  const ben=body.ben;
  if(!Number.isInteger(ben)||ben<0||ben>=3)return deny(400,'Bến thuyền không hợp lệ');
  const south=viec==='di';
  if(position.z!==(south?PLD.nam:PLD.bac)||!near(position,(south?PLD.ben.nam:PLD.ben.bac)[ben]))return deny(409,'Đứng gần đúng bến Thuyền phu mới được đi','xa-ben');
  if((Number(hero.gold)||0)<g.gia)return deny(409,`Không đủ ${g.gia.toLocaleString('vi-VN')} lượng`,'thieu-tien');
  hero.gold-=g.gia;
  if(south){hero.pld={id:crypto.randomUUID(),bd:Date.now(),ben,dl:0};transfer(337+ben,PLD.thuyen[0]);}
  else transfer(PLD.nam,PLD.veNam[ben]);
  await save();return respond({talk:[south?`Lên thuyền bến ${ben+1}. ${g.capBo} phút nữa tới bờ Bắc.`:'Đã về bờ Nam.']});
}
