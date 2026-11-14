import TK from './tong-kim.json';
import {movementEpoch} from './movement-epoch.js';

export const TK_REVIVE_WAIT_MS=8000;
// Existing Web TK behavior is full HP/MP. This is a server-owned rule,
// separate from the 10% public/ferry/other activity resurrection policy.
export const TK_REVIVE_HEALTH=Object.freeze({hp:1,mp:1});
export async function tkRevivePlan(raw,uid,slot,hero,now=Date.now()){
  const luc=hero.srv?.chet?.luc;
  if(!Number.isSafeInteger(luc)||luc<0||luc>now||now-luc<TK_REVIVE_WAIT_MS)
    return {ok:false,status:409,message:'Chưa đủ thời gian hồi sinh Tống Kim hoặc cần đối soát mốc trọng thương'};
  const member=await raw.prepare('SELECT phe FROM tong_kim WHERE user_id=? AND slot=?').bind(uid,slot).first();
  const phe=member?.phe;
  if(phe!==0&&phe!==1)return {ok:false,status:403,message:'Chưa có phe Tống Kim hợp lệ'};
  const at=TK.phe[phe].hau.diem[0];
  return {ok:true,destination:{z:TK.bai,x:at[0],y:at[1]},rule:TK_REVIVE_HEALTH,
    guards:[raw.prepare('INSERT INTO chan_nt(x) SELECT NULL WHERE NOT EXISTS(SELECT 1 FROM tong_kim WHERE user_id=? AND slot=? AND phe=?)').bind(uid,slot,phe)]};
}
// After the new same-zone resurrection protocol is used, every pulse must
// identify its originating World. Missing frames cannot bypass the fence.
export function staleTkPulse(hero,cid,body){
  if(hero.viTri?.z!==TK.bai||!Object.hasOwn(hero.srv||{},'tkRevive'))return false;
  return body.frame?.cid!==cid||body.frame?.epoch!==movementEpoch(hero);
}
