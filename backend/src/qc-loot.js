import SOURCE from './drops-source.json';
import NATIVE from './trang-bi-native.json';
import {normalDropRewards,eliteDropRewards,dropItemKey} from './drop-weighted.js';
import {roiTrangBiNguon} from './trangbi.js';
import {itemRandom} from './so-nhap-trang-bi.js';
export const QC_LOOT=Object.freeze({kind:'qcLoot',rolls:24,metadataBytes:64*1024,recordBytes:72*1024,pending:56});
const fields=new Set(['qcDrop','tpl','lv','se','x','y','seed','loot']),bytes=value=>new TextEncoder().encode(JSON.stringify(value)).byteLength;
const integer=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const keys=(o,wanted)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===[...wanted].sort().join(',');
export const hasQcLootTable=(zone,tpl)=>!!SOURCE.tables[SOURCE.maps[zone]?.[tpl]?.file];
export function makeQcLoot(victim,zone,luck,seed){
 if(!hasQcLootTable(zone,victim.tpl))return null;
 if(!integer(seed,0,0xffffffff)||!integer(luck,0,255)||!integer(victim.lvl,1,200)||!integer(victim.se,0,4))throw Error('invalid-qc-victim');
 const next=itemRandom(seed),random=()=>next(0x100000000)/0x100000000;
 const result=victim.ta?eliteDropRewards(zone,victim.tpl,victim.lvl,victim.se,random):normalDropRewards(zone,victim.tpl,victim.lvl,victim.se,random);
 if(result===null)return null;
 const items=[];
 for(const row of result.rows){
  if(row[0]===0){const item=roiTrangBiNguon(zone,victim.tpl,victim.lvl,row,!!victim.ta,luck,{series:victim.se,random});if(item)items.push(item);}
  else{const k=dropItemKey(row[0],row[1],row[2]);if(k)items.push({k,n:1});}
 }
 const metadata={qcDrop:1,tpl:victim.tpl,lv:victim.lvl,se:victim.se,x:Math.round(victim.x),y:Math.round(victim.y),seed,loot:JSON.stringify({items,money:result.money,luck})};
 if(!validQcLootMetadata(metadata))throw Error('invalid-qc-loot-result');
 return Object.freeze(metadata);
}
// Three outcomes, never two. 'malformed' is certain: the structure is wrong whatever any catalog says.
// 'catalog' means the structure is sound but a fact it names (item key, pcNative schema above ours) is unknown to
// THIS deployment's data; a newer deployment may legitimately have produced it, so it is not proof of damage.
// Callers that can retry must defer on 'catalog' and may quarantine only on 'malformed'.
export const QC_LOOT_STATE=Object.freeze({ok:'ok',malformed:'malformed',catalog:'catalog'});
const {ok:OK,malformed:MALFORMED,catalog:CATALOG}=QC_LOOT_STATE,PC_NATIVE_VERSION=4;
function inspectItem(it){
 if(!it||typeof it.k!=='string'||it.n!==1)return MALFORMED;
 if(!it.pcNative)return !keys(it,['k','n'])?MALFORMED:SOURCE.itemKeys.includes(it.k)?OK:CATALOG;
 const p=it.pcNative;
 if(Number.isSafeInteger(p.version)&&p.version>PC_NATIVE_VERSION)return CATALOG;
 const sound=keys(it,['k','n','s','d','m','pcNative'])&&integer(it.s,0,4)&&integer(it.m,1,200)&&
  Array.isArray(it.d)&&it.d.length<=6&&it.d.every(d=>Array.isArray(d)&&d.length===2&&typeof d[0]==='string'&&d[0].length<=64&&Number.isSafeInteger(d[1]))&&
  keys(p,['version','seed','luck','levels','magic'])&&p.version===PC_NATIVE_VERSION&&integer(p.seed,0,0xffffffff)&&integer(p.luck,0,255)&&
  Array.isArray(p.levels)&&p.levels.length>=1&&p.levels.length<=6&&p.levels.every(l=>integer(l,1,10))&&
  Array.isArray(p.magic)&&p.magic.length===it.d.length&&p.magic.length<=p.levels.length&&p.magic.every(m=>Array.isArray(m)&&m.length>=2&&m.length<=4&&m.every(Number.isSafeInteger));
 return !sound?MALFORMED:Object.hasOwn(NATIVE.items,it.k)?OK:CATALOG;
}
// Pure: only the JSON.parse of the stored string is guarded (a string that does not parse is certainly damaged).
export function inspectQcLoot(metadata){
 if(!metadata||Object.keys(metadata).length!==fields.size||Object.keys(metadata).some(k=>!fields.has(k))||metadata.qcDrop!==1||!integer(metadata.tpl,1,100000)||!integer(metadata.lv,1,200)||!integer(metadata.se,0,4)||!integer(metadata.x,-1000000,1000000)||!integer(metadata.y,-1000000,1000000)||!integer(metadata.seed,0,0xffffffff)||typeof metadata.loot!=='string'||bytes(metadata)>QC_LOOT.metadataBytes)return {state:MALFORMED,error:'invalid-qc-loot-metadata'};
 let value;try{value=JSON.parse(metadata.loot);}catch{return {state:MALFORMED,error:'invalid-qc-loot-metadata'};}
 if(!keys(value,['items','money','luck'])||!integer(value.money,0,Number.MAX_SAFE_INTEGER)||!integer(value.luck,0,255)||!Array.isArray(value.items)||value.items.length>QC_LOOT.rolls)return {state:MALFORMED,error:'invalid-qc-loot-snapshot'};
 let state=OK;
 for(const item of value.items){const s=inspectItem(item);if(s===MALFORMED)return {state:MALFORMED,error:'invalid-qc-loot-snapshot'};if(s===CATALOG)state=CATALOG;}
 return state===OK?{state,value}:{state,error:'invalid-qc-loot-snapshot'};
}
export function readQcLoot(metadata){
 const r=inspectQcLoot(metadata);
 if(r.state!==OK)throw Error(r.error);
 return r.value;
}
export function validQcLootMetadata(metadata){return inspectQcLoot(metadata).state===OK;}
export function canQueueQcLoot(ph){return (ph.qcDrops?.size||0)<QC_LOOT.pending;}
export function validQcLootGrant(g){
 return !!g&&g.kind===QC_LOOT.kind&&g.kn===0&&typeof g.id==='string'&&g.id.length>0&&g.id.length<=128&&typeof g.account==='string'&&g.account.length>0&&g.account.length<=64&&integer(g.uid,1,Number.MAX_SAFE_INTEGER)&&integer(g.characterId,1,Number.MAX_SAFE_INTEGER)&&integer(g.slot,0,2)&&integer(g.zone,0,99999)&&validQcLootMetadata(g.metadata)&&Array.isArray(g.tin)&&g.tin.length<=4&&g.tin.every(t=>typeof t==='string'&&t.length<=256)&&bytes({v:1,type:'drop',value:g})<=QC_LOOT.recordBytes;
}
export function newQcLootGrant(account,owner,zone,metadata){
 const grant={id:crypto.randomUUID(),account,uid:owner?.uid,slot:owner?.o,characterId:owner?.characterId,kind:QC_LOOT.kind,zone,kn:0,tin:[],metadata:{...metadata}};
 if(!validQcLootGrant(grant))throw Error('invalid-qc-loot-owner');
 return Object.freeze(grant);
}
