// Local-only fixture entry (never the deployment entry): Durable Object `Phong` thật + hook tối thiểu để bơm grant vào outbox,
// chạy publisher MỚI (publishRoomRewards qua qcEvent, đúng đường sản phẩm) và hoán sang publisher CŨ (fixture 36e518d^1).
import worker,{Phong as OriginalPhong} from '../src/index.js';
import {loadQc,qcEvent} from '../src/phong/qc-storage.js';
import {queueRoomReward} from '../src/room-rewards.js';
import * as oldPublisher from 'old-room-rewards';
export default worker;
const ids=ph=>['qcCho','snCho','mcvCho'].flatMap(m=>[...(ph[m]||new Map()).values()].flatMap(e=>(e._grants||[]).map(g=>g.id)));
export class Phong extends OriginalPhong{
  // Fixture cô lập: alarm retry (5 giây) của Phong KHÔNG được publish nền, nếu không nó có thể chạy trước khi test chèn receipt lệch hoặc
  // trước lượt publisher tường minh và làm kết quả phụ thuộc lịch chạy. Chỉ các lượt /__publish và /__old_flush tường minh được publish.
  async alarm(){}
  async fetch(request){
    const path=new URL(request.url).pathname;
    if(path==='/__queue'){
      const {mapName,account,uid,characterId,kind,zone,kn,metadata}=await request.json();let id;
      await qcEvent(this,()=>{
        if(!queueRoomReward(this,mapName,account,{uid,characterId,o:0},kind,zone,kn,[],metadata))throw Error('fixture grant rejected');
        const grants=this[mapName].get(account)._grants;id=grants[grants.length-1].id;
      });
      return Response.json({id});
    }
    if(path==='/__publish'){await qcEvent(this,async()=>{},{publish:true});await loadQc(this);return Response.json({outbox:ids(this)});}
    if(path==='/__old_flush'){await qcEvent(this,()=>oldPublisher.flushRoomRewards(this));await loadQc(this);return Response.json({outbox:ids(this)});}
    if(path==='/__outbox'){await loadQc(this);return Response.json({outbox:ids(this)});}
    return super.fetch(request);
  }
}
