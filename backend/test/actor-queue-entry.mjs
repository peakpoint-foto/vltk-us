// Test-only queue gate/inspector. Deployment uses backend/src/index.js.
import worker,{Phong as OriginalPhong} from '../src/index.js';
import {qcEvent,loadQc} from '../src/phong/qc-storage.js';
export default worker;
export class Phong extends OriginalPhong{
  async dungBaiWS(sock,refresh=true){
    const valid=await super.dungBaiWS(sock,refresh);
    if(this.testHolding&&refresh)await this.env.GATE.fetch('https://gate/validated');
    return valid;
  }
  async fetch(request){
    const path=new URL(request.url).pathname;
    if(path==='/__hold'){
      this.testHolding=true;
      try{await qcEvent(this,()=>this.env.GATE.fetch('https://gate/hold'));}
      finally{this.testHolding=false;}
      return Response.json({ok:true});
    }
    if(path==='/__actor_state'){
      await loadQc(this);
      return Response.json({actors:[...(this.qcActorViews||[])],hp:[...(this.qc?.get(319)?.mobs.values()||[])].map(m=>[m.u,m.hp])});
    }
    return super.fetch(request);
  }
}
