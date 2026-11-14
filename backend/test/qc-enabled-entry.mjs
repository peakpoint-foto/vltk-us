// Local-only inspector/legacy outbox fixture, never the deployment entry.
import worker,{Phong as OriginalPhong} from '../src/index.js';
import {loadQc,qcEvent} from '../src/phong/qc-storage.js';
import {queueRoomReward} from '../src/room-rewards.js';
export default worker;
export class Phong extends OriginalPhong{
  async fetch(request){
    const path=new URL(request.url).pathname;
    if(path==='/__qc_state'){
      await loadQc(this);
      return Response.json({zones:[...(this.qc?.keys()||[])],mobs:[...(this.qc?.values()||[])].reduce((n,q)=>n+q.mobs.size,0),actors:this.qcDon?.size||0});
    }
    if(path==='/__earned_before_disable'){
      const {uid,characterId,account}=await request.json();let id;
      await qcEvent(this,()=>{
        if(!queueRoomReward(this,'qcCho',account,{uid,characterId,o:0},'qcKq',2,7))throw Error('fixture grant rejected');
        id=this.qcCho.get(account)._grants[0].id;
      });
      return Response.json({id});
    }
    return super.fetch(request);
  }
}
