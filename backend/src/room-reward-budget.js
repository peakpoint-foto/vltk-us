// Heap limits apply to unpublished rewards. Published summaries may be evicted;
// their EXP and claim identity already live in D1.
import {TIEU_KY_NHI_REWARD,validRoomRewardExp} from './quest-room-reward.js';
export const ROOM_REWARD_LIMITS = Object.freeze({accounts:256,pending:8,messages:4,messageLength:256,metadataBytes:1024});
export const rewardLines = values => (values || []).slice(-ROOM_REWARD_LIMITS.messages).map(v=>String(v).slice(0,ROOM_REWARD_LIMITS.messageLength));
const lines=rewardLines;

// A persisted source snapshot may later be replayed after D1 accepted its grant.
// Treat its IDs as immutable even when loading a snapshot from an older version.
export function sealRoomRewardSnapshot(ph,mapName) {
  for(const entry of ph[mapName]?.values()||[])for(const grant of entry._grants||[])grant._sealed=true;
}

// Room responses are display data. Never let consuming a notice erase a grant
// that was enqueued while another handler was awaiting storage.
export function takeRoomRewardNotice(ph,mapName,account) {
  const map=ph[mapName],entry=map?.get(account);
  if(!entry||entry._noticeRead)return undefined;
  const notice={kn:entry.kn,tin:rewardLines(entry.tin)};
  if(entry._grants?.length||entry._legacy||(!entry._published&&Number(entry.kn)>0))map.set(account,{...entry,_noticeRead:true});
  else map.delete(account);
  return notice;
}

// Plan the entire contributor group before changing any queue. A full queue
// must leave both the monster and all contributors' rewards unchanged.
export function queueRoomRewards(ph,mapName,awards) {
  const P=ROOM_REWARD_LIMITS,map=ph[mapName]||new Map(),plans=new Map();
  if(!Array.isArray(awards)||awards.length>P.accounts)return false;
  for(const {account,owner,kind,zone,kn,tin=[],metadata={},objective=null} of awards) {
    if(objective!==null&&(!['qcKq','mcvKq'].includes(kind)||!Number.isSafeInteger(objective?.kills)||objective.kills<=0||objective.kills>100000||!/^\d{4}-\d{2}-\d{2}$/.test(String(objective?.week))))return false;
    if(typeof account!=='string'||!account||account.length>64||!validRoomRewardExp({kind,zone,kn})||!['qcKq','snThuong','mcvKq',TIEU_KY_NHI_REWARD].includes(kind)||!Number.isInteger(zone)||zone<0||zone>=100000)return false;
    if(!Array.isArray(tin)||!metadata||typeof metadata!=='object'||Array.isArray(metadata))return false;
    const fields=Object.entries(metadata);
    if(kind===TIEU_KY_NHI_REWARD&&(fields.length||!Number.isSafeInteger(owner?.uid)||owner.uid<=0||!Number.isInteger(owner?.o)||owner.o<0||owner.o>2||!Number.isSafeInteger(owner?.characterId)||owner.characterId<=0))return false;
    if(fields.length>8||fields.some(([key,value])=>key.length>32||(value!==null&&!['string','number','boolean'].includes(typeof value))||(typeof value==='string'&&value.length>128)||(typeof value==='number'&&!Number.isFinite(value))))return false;
    if(new TextEncoder().encode(JSON.stringify(metadata)).byteLength>P.metadataBytes)return false;
    const old=plans.get(account)||map.get(account)||{kn:0,tin:[],_grants:[]};
    const total=(Number(old.kn)||0)+kn;if(!Number.isSafeInteger(total))return false;
    const legacy=old._legacy||(!old._published&&!old._grants?.length&&Number(old.kn)>0?{id:crypto.randomUUID(),account,source:mapName,kn:old.kn,tin:old.tin}:null);
    const grant={account,uid:Number(owner?.uid)||null,slot:Number.isInteger(owner?.o)?owner.o:0,characterId:owner?.characterId||null,kind,zone,kn,tin:lines(tin),metadata:{...metadata},...(objective?{objective:{week:objective.week,kills:objective.kills}}:{})};
    const pending=[...(old._grants||[])];
    // A publish attempt seals its receipt, including an ambiguous commit. Only
    // untouched QC/MCV receipts can be coalesced; hedgehog counters stay per event.
    const index=kind==='snThuong'||kind===TIEU_KY_NHI_REWARD?-1:pending.findIndex(g=>!g._sealed&&g.uid===grant.uid&&g.slot===grant.slot&&g.characterId===grant.characterId&&g.kind===kind&&g.zone===zone&&JSON.stringify(g.metadata||{})===JSON.stringify(metadata)&&(!objective||g.objective?.week===objective.week));
    if(index>=0) {
      const previous=pending[index],sum=previous.kn+kn;if(!Number.isSafeInteger(sum))return false;
      const kills=(previous.objective?.kills||0)+(objective?.kills||0);
      if(kills>100000)return false;
      pending[index]={...previous,kn:sum,tin:lines([...previous.tin,...grant.tin]),...(objective?{objective:{week:objective.week,kills}}:{})};
    } else {
      if(pending.length>=P.pending)return false;
      pending.push({id:crypto.randomUUID(),...grant});
    }
    plans.set(account,{...old,kn:total,tin:lines([...(old.tin||[]),...tin]),_grants:pending,_noticeRead:false,...(legacy?{_legacy:legacy}:{})});
  }
  let size=map.size+[...plans.keys()].filter(key=>!map.has(key)).length;
  const evict=[];
  for(const [key,value] of map) {
    if(size<=P.accounts)break;
    if(!plans.has(key)&&value._published&&!value._grants?.length&&!value._legacy){evict.push(key);size--;}
  }
  if(size>P.accounts)return false;
  for(const key of evict)map.delete(key);
  for(const [key,value] of plans){map.delete(key);map.set(key,value);}
  ph[mapName]=map;
  return true;
}
