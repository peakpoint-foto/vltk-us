import {validHealth} from './canonical-health.js';
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const nonce=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const positive=v=>Number.isSafeInteger(v)&&v>0;
function actionOf(value){
  if(!object(value)||!['farm','town','return','phu','thanhanh','signup','ferry','revive','activity-exit'].includes(value.kind))throw Error('Yêu cầu chuyển bãi không hợp lệ');
  const action={kind:value.kind};
  if(value.kind==='revive'){
    if(typeof value.death!=='string'||!value.death.length||value.death.length>80)throw Error('Xác nhận trọng thương không hợp lệ');
    action.death=value.death;
    if(value.z!==undefined){if(!positive(value.z))throw Error('Thành hồi sinh không hợp lệ');action.z=value.z;}
  }
  if(value.kind==='activity-exit'||value.activity!==undefined||value.run!==undefined){
    if(!['revive','activity-exit'].includes(value.kind)||!['va','vd'].includes(value.activity)||typeof value.run!=='string'||!value.run.length||value.run.length>80)throw Error('Lượt hoạt động không hợp lệ');
    action.activity=value.activity;action.run=value.run;
  }
  if(value.kind==='ferry'){
    if(!['di','ve','cap','huy','chet','recover'].includes(value.viec))throw Error('Việc Thuyền phu không hợp lệ');
    action.viec=value.viec;
    if(value.viec==='di'||value.viec==='ve'){if(!Number.isInteger(value.ben)||value.ben<0||value.ben>=3)throw Error('Bến thuyền không hợp lệ');action.ben=value.ben;}
    if(value.trip!==null&&(typeof value.trip!=='string'||!value.trip.length||value.trip.length>160))throw Error('Mã chuyến thuyền không hợp lệ');
    action.trip=value.trip;
  }
  if(['farm','town','phu','thanhanh'].includes(value.kind)){if(!positive(value.z))throw Error('Bãi đến không hợp lệ');action.z=value.z;}
  if(['phu','thanhanh'].includes(value.kind)){if(!positive(value.u))throw Error('Vật phẩm không hợp lệ');action.u=value.u;}
  if(value.kind==='signup'){if(value.phe!==0&&value.phe!==1)throw Error('Phe không hợp lệ');action.phe=value.phe;}
  if(value.c!==undefined){if(value.c!==0&&value.c!==1)throw Error('Bản quái không hợp lệ');action.c=value.c;}
  return action;
}
// Thần Hành Phù đi bãi/thành bằng cùng kind "thanhanh" của /api/travel: chỉ cần bãi đến + mã vật phẩm.
export const thanHanhAction=(a,u)=>a?.kind==='farm'||a?.kind==='town'?{kind:'thanhanh',z:a.z,u}:a;
// Hoàn lại phần nhịp đã rút (takePending) khi gói không tới được máy chủ — dùng chung cho nhịp và chuyển bãi.
export function restorePending(pending,extra,w,phong){
  if(!extra)return;
  pending.kills.unshift(...extra.k);pending.at.unshift(...extra.at);pending.nhat.unshift(...extra.nhat);pending.deaths+=extra.chet;
  if(!pending.uong.batch)for(const [u,n] of extra.uong)pending.uong.set(u,(pending.uong.get(u)||0)+n);
  if(extra.hit&&w?.hitLog)w.hitLog.unshift(...extra.hit);
  if(extra.hao&&w?.hao)for(let i=0;i<3;i++)w.hao[i]=(w.hao[i]||0)+(extra.hao[i]||0);
  if(extra.luyen&&w?.luyenDem)for(const [id,n] of extra.luyen)w.luyenDem.set(id,(w.luyenDem.get(id)||0)+n);
  if(extra.ph&&phong?.w===w&&phong.nhipD&&phong.nhipSt){
    for(const [u,v] of extra.ph.d||[])phong.nhipD.set(u,(phong.nhipD.get(u)||0)+v);
    for(const [u,a,b] of extra.ph.st||[]){const cu=phong.nhipSt.get(u);phong.nhipSt.set(u,cu?[Math.max(cu[0],a),Math.max(cu[1],b)]:[a,b]);}
  }
}
function validPending(value){
  try{
    const p=value?.intent;if(!object(value)||!object(p)||!positive(p.cid)||!nonce(p.stream)||!positive(p.seq)||!positive(p.from)||!Number.isSafeInteger(p.epoch)||p.epoch<0)return false;
    return JSON.stringify({...actionOf(value),intent:p})===JSON.stringify(value);
  }catch{return false;}
}
export class TravelQueue{
  constructor(storage){this.storage=storage;this.key=null;this.ready=false;this.active=null;this._pending=null;}
  get pending(){return this._pending?structuredClone(this._pending):null;}
  open(key){
    this.key='jx-travel-v1:'+key;this.ready=false;this.active=null;this._pending=null;
    try{
      if(!this.storage)return false;
      const raw=this.storage.getItem(this.key),state=raw===null?{v:1,pending:null}:JSON.parse(raw);
      if(state?.v!==1||(state.pending!==null&&!validPending(state.pending)))return false;
      this._pending=state.pending;return this.ready=true;
    }catch{return false;}
  }
  bind(opened){
    const d=opened?.drinks;
    if(!this.ready||d?.v!==2||!positive(d.cid)||!nonce(d.stream)||!Object.hasOwn(d.acks||{},d.stream)||this._pending&&this._pending.intent.cid!==d.cid)return false;
    const receipt=opened.nv?.srv?.travel,seq=receipt?.cid===d.cid?receipt.streams?.[d.stream]?.seq??0:0;
    if(!Number.isSafeInteger(seq)||seq<0)return false;
    this.active={cid:d.cid,stream:d.stream,seq};return true;
  }
  persist(pending){
    try{this.storage.setItem(this.key,JSON.stringify({v:1,pending}));return true;}catch{return false;}
  }
  prepare(value,hero){
    if(!this.ready||!this.active)throw Error('Chưa thể xác nhận chuyển bãi — hãy vào lại nhân vật');
    if(this._pending)throw Error('Một yêu cầu chuyển bãi đang chờ xác nhận');
    const action=actionOf(value),from=hero?.viTri?.z,epoch=hero?.srv?.travelEpoch??0,seq=this.active.seq+1;
    if(!positive(from)||!Number.isSafeInteger(epoch)||epoch<0||!positive(seq))throw Error('Vị trí chuyển bãi chưa được xác nhận');
    const request={...action,intent:{cid:this.active.cid,stream:this.active.stream,seq,from,epoch}};
    if(!this.persist(request))throw Error('Không lưu yêu cầu chuyển bãi được — hãy thử lại');
    this._pending=request;return this.pending;
  }
  complete(reply){
    const pending=this._pending,t=reply?.travel,identity=reply?.character,position=reply?.nv?.viTri,di=reply?.di;
    if(!pending||['revive','activity-exit'].includes(pending.kind)&&!validHealth(reply?.health)||!t||t.cid!==pending.intent.cid||t.stream!==pending.intent.stream||t.seq!==pending.intent.seq
      ||identity?.cid!==t.cid||!Number.isSafeInteger(identity.ver)||identity.ver<0||!position||!positive(position.z)||!Number.isFinite(position.x)||!Number.isFinite(position.y)
      ||di?.z!==position.z||di.at?.length!==2||di.at[0]!==position.x||di.at[1]!==position.y)return {ok:false,persisted:false};
    if(this.active?.stream===t.stream)this.active.seq=Math.max(this.active.seq,t.seq);
    if(!this.persist(null))return {ok:true,persisted:false};
    this._pending=null;return {ok:true,persisted:true};
  }
  reconcile(reply){
    const pending=this._pending,identity=reply?.character,position=reply?.nv?.viTri,d=reply?.drinks;
    if(!pending||identity?.cid!==pending.intent.cid||!Number.isSafeInteger(identity.ver)||identity.ver<0
      ||!positive(position?.z)||!Number.isFinite(position.x)||!Number.isFinite(position.y)||d?.cid!==identity.cid||d.v!==2)return {ok:false,persisted:false};
    const state=reply.nv.srv?.travel,seq=state?.cid===identity.cid?state.streams?.[this.active?.stream]?.seq??0:0;
    if(!Number.isSafeInteger(seq)||seq<0)return {ok:false,persisted:false};
    if(this.active){if(Object.hasOwn(d.acks||{},this.active.stream))this.active.seq=seq;else this.active=null;}
    if(!this.persist(null))return {ok:true,persisted:false};
    this._pending=null;return {ok:true,persisted:true};
  }
}
