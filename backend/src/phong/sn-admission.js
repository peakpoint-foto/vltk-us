import {qcEvent} from './qc-storage.js';
import {SAN_NHIM} from './san-nhim.js';
import {readSnQuota} from './sn-quota.js';
import {actorSnapshotFresh} from './actor-state.js';

export function snAttack(ph,sock,message,{beforeAdmit}={}){
  let actor;
  return qcEvent(ph,async permit=>{
    if(sock.closed||(beforeAdmit&&!actorSnapshotFresh(actor)))return;
    const quota=await readSnQuota(ph,sock);
    if(beforeAdmit&&!actorSnapshotFresh(actor))return;
    SAN_NHIM.dam(ph,sock,message,quota,permit);
  },{admit:async()=>{if(beforeAdmit){actor=await beforeAdmit();if(!actor)return;}return SAN_NHIM.admit(ph,sock,message);},publish:true});
}
