import {attackVaRun,readVaRun,tickVaRun,castVaRun} from '../pve-runs.js';
import {PveError} from '../pve-va-state.js';
import {XungDot} from '../nguyentu.js';

// Session, slot identity and current zone have already been checked by Phong.
// Reload the run from the character for admission; never take owner/run from
// an attacker's uid/slot fields. D1 is the authority across DO restarts.
export async function vaRoomMessage(owner,sock,message){
  try{
    if(![464,480].includes(sock.zone))return;
    if(message.t==='vah'||message.t==='vaAn')return;
    if(message.v!==(message.t==='vaCast'?3:2))throw new PveError('pve-envelope');
    const c={env:owner.env,nd:{id:sock.uid}},identity={slot:sock.o,characterId:sock.characterId};
    if(message.t==='vaVao'){
      const row=await owner.env.DB.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=?').bind(sock.uid,sock.o).first();
      if(row?.id!==sock.characterId)throw new PveError('pve-character');
      const runId=JSON.parse(row.data).va?.dang?.run;
      if(!runId){sock.ws.send(JSON.stringify({t:'va',p:null}));return;}
      const result=await readVaRun(c,{...identity,runId});
      if(result.status!=='active'||result.p.bai!==sock.zone)throw new PveError('pve-location');
      sock.vaRun=runId;sock.ws.send(JSON.stringify({t:'va',p:result.p}));return;
    }
    if(!sock.vaRun)throw new PveError('pve-admission');
    if(message.epoch!==sock.vaRun||message.stream!==sock.vaRun)throw new PveError('pve-envelope');
    if(message.t==='vaCast'){
      const result=await castVaRun(c,{...identity,runId:sock.vaRun,packet:message});
      sock.ws.send(JSON.stringify({t:'vaCast',cast:result.castProof,replayed:result.replayed,p:result.status==='active'?result.p:null}));return;
    }
    const result=message.t==='vaTick'
      ?await tickVaRun(c,{...identity,runId:sock.vaRun})
      :await attackVaRun(c,{...identity,runId:sock.vaRun,packet:message});
    sock.ws.send(JSON.stringify({t:'va',p:result.status==='active'?result.p:null}));
  }catch(error){
    if(!(error instanceof PveError)&&!(error instanceof XungDot))throw error;
    sock.ws.send(JSON.stringify({t:'loi',ma:error instanceof XungDot?'xung-dot':error.code,
      loi:error.code==='pve-dead'?'Nhân vật đang trọng thương. Hãy rời ải để hồi sinh.':'Chưa xác nhận được thao tác Vượt Ải. Hãy đồng bộ lại lượt đang chơi.'}));
  }
}
