const integer=v=>Number.isSafeInteger(v)&&v>=0;
const epochOf=reply=>reply.character?.epoch??(reply.nv&&('viTri'in reply.nv||'srv'in reply.nv)?reply.nv.srv?.travelEpoch??0:null);
export class CharacterView{
  constructor(){this.cid=null;this.ver=0;this.epoch=0;}
  bind(frame){
    if(!Number.isSafeInteger(frame?.cid)||frame.cid<=0||!integer(frame.ver)||!integer(frame.epoch))throw Error('Chưa có phiên bản nhân vật hợp lệ');
    this.cid=frame.cid;this.ver=frame.ver;this.epoch=frame.epoch;
  }
  accepts(reply){
    const frame=reply.character,epoch=epochOf(reply);
    if(frame&&(frame.cid!==this.cid||!integer(frame.ver)||frame.ver<this.ver))return false;
    return epoch===null||integer(epoch)&&epoch>=this.epoch;
  }
  observe(reply){
    if(!this.accepts(reply))return false;
    if(reply.character)this.ver=Math.max(this.ver,reply.character.ver);
    const epoch=epochOf(reply);if(epoch!==null)this.epoch=Math.max(this.epoch,epoch);
    return true;
  }
}
