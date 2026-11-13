import {qcEvent} from './qc-storage.js';
import {SAN_NHIM} from './san-nhim.js';
import {readSnQuota} from './sn-quota.js';

export function snAttack(ph,sock,message){
  return qcEvent(ph,async permit=>{
    if(sock.closed)return;
    const quota=await readSnQuota(ph,sock);
    SAN_NHIM.dam(ph,sock,message,quota,permit);
  },{admit:()=>SAN_NHIM.admit(ph,sock,message),publish:true});
}
