import CATALOG from '../pve-catalog.json';
import HP from '../mob-hp.json';
import {nativePveHp} from '../pve-hp.js';
import {json,loi} from '../util.js';
import {PveWorldError} from '../pve-world.js';
import {loadNativePveSource} from '../pve-native-source.js';
import {qcEvent,qcAlarm} from './qc-storage.js';
import {issuePveActionStream,runPveAction} from './pve-action.js';
import {readPveActionOwner,validPveOwnerRequest,samePveOwner} from '../pve-action-owner.js';
import {validatePveDeathObservation} from './pve-death.js';
import {tinhChiso} from '../chiso.js';
import {publishPveReceipt} from '../pve-receipts.js';
import {ensurePveSchema} from '../pve-schema.js';
const hpSource=CATALOG.hpSource;
const sourceError=()=>{throw new PveWorldError('Chỉ số hoặc chính sách NPC native chưa được hỗ trợ đầy đủ','pve-source',503);};
const stateError=()=>{throw new PveWorldError('World native đã hỏng hoặc thay nguồn — cần đối soát dữ liệu','pve-world',503);};
function randomInt(max){
  if(!Number.isSafeInteger(max)||max<1||max>0x7fffffff)sourceError();
  const limit=Math.floor(0x100000000/max)*max,draw=new Uint32Array(1);do{crypto.getRandomValues(draw);}while(draw[0]>=limit);return draw[0]%max;
}
function facts(row,data,random=randomInt){
  const policy=data.worldPolicy,template=data.templates[row.tpl];
  if(!template||!Number.isSafeInteger(row.tpl)||row.tpl<0||![0,3].includes(row.record_kind)||!Number.isSafeInteger(row.native_x)||!Number.isSafeInteger(row.native_y)||typeof row.key!=='string'||!/^\d+:\d+:\d+$/.test(row.key))sourceError();
  let level=row.level,series=row.series;
  if(row.record_kind===0&&policy.levelAuto!==0){const[low,high]=policy.level||[];if(!Number.isSafeInteger(low)||!Number.isSafeInteger(high)||low<1||high<low||high>HP.maxLevel)sourceError();level=low===high?low:low+random(high-low+1);}
  if(row.record_kind===0&&policy.seriesAuto!==0){const weights=policy.seriesWeights;if(!Array.isArray(weights)||weights.length!==5||weights.some(n=>!Number.isSafeInteger(n)||n<0))sourceError();const total=weights.reduce((n,v)=>n+v,0);series=0;if(total>1){const roll=random(total);let sum=0;for(let i=0;i<5;i++){sum+=weights[i];if(roll<sum){series=i;break;}}}}
  if(!Number.isSafeInteger(level)||level<1||level>HP.maxLevel||!Number.isInteger(series)||series<0||series>4)sourceError();
  let hpMax=null;
  if(row.record_kind===0){hpMax=nativePveHp(row.tpl,series,level);if(!Number.isSafeInteger(hpMax)||hpMax<1||!Number.isSafeInteger(template.reviveFrames))sourceError();}
  return {tpl:row.tpl,kind:row.record_kind,level,series,hpMax,x:row.native_x,y:row.native_y,reviveFrames:template.reviveFrames};
}
const snapshot=q=>({v:2,zone:q.zone,epoch:q.epoch,rev:q.rev,nativeSource:q.nativeSource,hpSource:q.hpSource,coordinates:'native-mps',projection:structuredClone(q.projection),actors:[...q.mobs.values()].sort((a,b)=>a.u<b.u?-1:a.u>b.u?1:0).map(a=>({id:a.u,spawn:a.spawn,life:a.life,tpl:a.tpl,kind:a.kind,level:a.level,series:a.series,hpMax:a.hpMax,hp:a.hp,x:a.x,y:a.y,reviveFrames:a.reviveFrames}))});
export function validateSharedPveWorld(q,zone,data){
  const ref=CATALOG.zones[zone]?.nativeSpawns;
  if(q.v!==2||q.zone!==zone||q.nativeSource!==ref.sha256||q.hpSource!==hpSource||typeof q.epoch!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(q.epoch)||!Number.isSafeInteger(q.rev)||q.rev<1||q.seq!==data.spawns.length||q.mobs.size!==data.spawns.length)stateError();
  const projection=q.projection,expectedProjection=data.projection;
  if(!projection||Object.keys(projection).length!==4||!['width','height','scale'].every(key=>projection[key]===expectedProjection[key])||!Array.isArray(projection.originMps)||projection.originMps.length!==2||projection.originMps.some((v,i)=>v!==expectedProjection.originMps[i]))stateError();
  const records=new Map(data.spawns.map(r=>[r.key,r]));
  for(const [id,a] of q.mobs){
    if(id!==a.u)stateError();
    const row=records.get(a.spawn);if(!row||a.life!==1||a.u!==q.epoch+':'+a.spawn+':1')stateError();
    const policy=data.worldPolicy,levelRange=row.record_kind===0&&policy.levelAuto!==0?policy.level:[row.level,row.level];
    const total=policy.seriesWeights.reduce((n,v)=>n+v,0),allowedSeries=row.record_kind===0&&policy.seriesAuto!==0?(total<=1?[0]:policy.seriesWeights.map((w,i)=>w>0?i:-1).filter(i=>i>=0)):[row.series];
    if(!Number.isSafeInteger(a.level)||a.level<levelRange[0]||a.level>levelRange[1]||!allowedSeries.includes(a.series))stateError();
    const expected=facts({...row,level:a.level,series:a.series},{...data,worldPolicy:{...policy,levelAuto:0,seriesAuto:0}});
    for(const key of ['tpl','kind','level','series','hpMax','x','y','reviveFrames'])if(a[key]!==expected[key])stateError();
    if(a.kind===0?(!Number.isSafeInteger(a.hp)||a.hp<0||a.hp>a.hpMax):a.hp!==null)stateError();records.delete(a.spawn);
    validatePveDeathObservation(q,a);
  }
  if(records.size)stateError();
}
export async function admitSharedPveWorld(ph,zone){
  const data=await loadNativePveSource(ph.env,zone);
  if(!Number.isSafeInteger(data.worldPolicy.levelAuto)||!Number.isSafeInteger(data.worldPolicy.seriesAuto)||!hpSource)sourceError();
  return qcEvent(ph,()=>{
    if(ph.qc?.size&&(!ph.qc.has(zone)||ph.qc.size!==1))stateError();
    let q=ph.qc?.get(zone);
    if(!q){
      q={v:2,zone,epoch:crypto.randomUUID(),rev:1,seq:data.spawns.length,nativeSource:CATALOG.zones[zone].nativeSpawns.sha256,hpSource,projection:structuredClone(data.projection),mobs:new Map()};
      for(const row of data.spawns){const base=facts(row,data),id=q.epoch+':'+row.key+':1';if(q.mobs.has(id))sourceError();q.mobs.set(id,{...base,u:id,spawn:row.key,life:1,hp:base.hpMax,dmg:new Map(),rewardOwners:new Map()});}
      (ph.qc||(ph.qc=new Map())).set(zone,q);
    }
    validateSharedPveWorld(q,zone,data);return snapshot(q);
  });
}
export class PveWorld{
  constructor(state,env){this.state=state;this.env=env;this.host={state,env,socks:new Set()};}
  async alarm(){return qcAlarm(this.host);}
  async fetch(request){
    if(this.env.PVE_ACTOR_PREVIEW!=='1')return loi(404,'World thử chưa được mở');
    const path=new URL(request.url).pathname;
    if(request.method!=='POST'||!['/admit','/stream','/action'].includes(path))return loi(404,'Không có chức năng world này');
    if(path==='/stream'){
      const owner=await request.json().catch(()=>null);
      if(!validPveOwnerRequest(owner))return loi(400,'Yêu cầu chủ phiên không hợp lệ');
      const expected=this.env.PVE_WORLDS?.idFromName('field-'+owner.zone);
      if(expected&&this.state.id.toString()!==expected.toString())return loi(409,'World không khớp bãi');
      if(!this.env.DB?.prepare)return loi(503,'Dữ liệu chủ phiên chưa sẵn sàng');
      try{
        const before=await readPveActionOwner(this.env.DB,owner),verify=async()=>{const current=await readPveActionOwner(this.env.DB,owner);if(!samePveOwner(before,current))throw new PveWorldError('Dữ liệu nhân vật đang thay đổi — thử lại','pve-owner-version');};
        const stream=await issuePveActionStream(this.host,before.context,verify);await verify();return json({context:before.context,stream});
      }catch(e){if(e instanceof PveWorldError)return loi(e.status,e.message,e.code);throw e;}
    }
    if(path==='/action'){
      const packetBody=await request.json().catch(()=>null);
      if(!packetBody||typeof packetBody!=='object'||Array.isArray(packetBody)||Object.keys(packetBody).length!==2||!Object.hasOwn(packetBody,'owner')||!Object.hasOwn(packetBody,'action'))return loi(400,'Yêu cầu hành động không hợp lệ');
      const owner=packetBody.owner;if(!validPveOwnerRequest(owner))return loi(400,'Yêu cầu chủ phiên không hợp lệ');
      const expected=this.env.PVE_WORLDS?.idFromName('field-'+owner.zone);
      if(expected&&this.state.id.toString()!==expected.toString())return loi(409,'World không khớp bãi');
      if(!this.env.DB?.prepare)return loi(503,'Dữ liệu chủ phiên chưa sẵn sàng');
      try{
        await ensurePveSchema(this.env.DB);
        const current=await readPveActionOwner(this.env.DB,owner),hero=JSON.parse(current.row.data),stats=tinhChiso(hero);
        if(!Array.isArray(stats.dmg)||!Number.isFinite(stats.dmg[0])||!Number.isFinite(stats.dmg[1])||stats.dmg[0]<0||stats.dmg[1]<stats.dmg[0])throw new PveWorldError('Chỉ số sát thương không hợp lệ','pve-damage',503);
        const low=Math.max(1,Math.round(stats.dmg[0])),high=Math.max(low,Math.round(stats.dmg[1]));
        // Damage is rolled from the server-read character stats; the client only
        // names a target and a skill, never an amount.
        const apply=async intent=>{
          const q=this.host.qc?.get(owner.zone),actor=q?.mobs.get(intent.target);
          if(!actor||actor.kind!==0||!Number.isSafeInteger(actor.hp)||actor.hp<=0)throw new PveWorldError('Mục tiêu không còn hiệu lực — hãy tải lại bãi','pve-target');
          const roll=high===low?low:low+randomInt(high-low+1),damage=Math.max(1,Math.min(actor.hp,Math.round(roll*(intent.skill===1?1.2:1))));
          actor.hp=actor.hp-damage;
          return {damage,hp:actor.hp,hpMax:actor.hpMax,dead:actor.hp===0};
        };
        const result=await runPveAction(this.host,current.context,packetBody.action,apply);
        const death=this.host.qc?.get(owner.zone)?.mobs.get(packetBody.action?.intent?.target)?.pveDeath;
        if(!death)return json(result);
        const account=await this.env.DB.prepare('SELECT ten FROM users WHERE id = ?').bind(owner.uid).first();
        const receipt=await publishPveReceipt(this.env.DB,{death,owner:{uid:owner.uid,slot:owner.o,characterId:owner.cid,zone:owner.zone},account:account?.ten||('uid:'+owner.uid)});
        return json({...result,receipt});
      }catch(e){if(e instanceof PveWorldError)return loi(e.status,e.message,e.code);throw e;}
    }
    const body=await request.json().catch(()=>null),zone=body?.zone;
    if(!body||Object.keys(body).some(k=>k!=='zone')||!Number.isSafeInteger(zone)||zone<0)return loi(400,'Bãi không hợp lệ');
    const expected=this.env.PVE_WORLDS?.idFromName('field-'+zone);
    if(expected&&this.state.id.toString()!==expected.toString())return loi(409,'World không khớp bãi');
    try{return json({world:await admitSharedPveWorld(this.host,zone)});}catch(e){if(e instanceof PveWorldError)return loi(e.status,e.message,e.code);throw e;}
  }
}
