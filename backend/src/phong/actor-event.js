import {qcEvent} from './qc-storage.js';
import {readActorSnapshot,rememberActorSnapshot,bindActorSnapshot,actorSnapshotFresh} from './actor-state.js';

export async function authorizeQueuedActor(ph,sock,request,{track=true,onDenied}={}){
  const view=await readActorSnapshot(ph.env,sock,request,onDenied);
  if(!view)return null;
  if(track&&!rememberActorSnapshot(ph,view)){onDenied?.('actor');return null;}
  bindActorSnapshot(sock,view);return view;
}
export function qcActorEvent(ph,sock,request,action,{track=true,onDenied,publish=false}={}){
  // QC/MCV have no quota read after authorization: commit their actor fence,
  // combat budget, damage and receipts together. SN retains its paid admission.
  return qcEvent(ph,async()=>{
    const actor=await authorizeQueuedActor(ph,sock,request,{track,onDenied});
    if(!actor||sock.closed||!actorSnapshotFresh(actor))return;
    return action(actor);
  },{publish});
}
