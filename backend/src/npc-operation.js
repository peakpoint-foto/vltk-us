// The menu version binds the selection. Receipts commit with character assets.
import {itemData} from './item-data.js';
const LIMIT=8;
const KINDS=new Set(['da-tau','market','kim-hoang','sat-thu','tay-luyen','vang:tien-dong','vang:vo-danh','vang:truyen-thuyet','vang:vo-song','hang:thao-duoc','hang:tuy-tien','hang:duoc-su','hang:nong-dan','huyen-tinh','su-kien:thang11','cong-trang:tin-su','cong-trang:cot-co']);
const validScope=scope=>scope===undefined||(typeof scope==='string'&&scope.length>0&&scope.length<=64);
const encoder=new TextEncoder();
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export class NpcOperationError extends Error {
  constructor(){super('Giao dịch đã thay đổi hoặc hết hiệu lực — hãy mở lại menu NPC');}
}
function fail(){throw new NpcOperationError();}
function encode(bytes){return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
function decode(value){
  if(typeof value!=='string'||!value.length||value.length>1024||!/^[A-Za-z0-9_-]+$/.test(value))fail();
  const padded=value.replaceAll('-','+').replaceAll('_','/').padEnd(Math.ceil(value.length/4)*4,'=');
  try{return Uint8Array.from(atob(padded),char=>char.charCodeAt(0));}catch{fail();}
}
async function key(secret){
  if(typeof secret!=='string'||!secret.length)fail();
  return crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
async function fingerprint(hero,kind){
  const bag=(hero.bag||[]).map(item=>({u:item.u,n:item.n,data:itemData(item)})).sort((a,b)=>a.u-b.u);
  const facts={bag,...(kind==='sat-thu'?{task:hero.satThu??null,lvl:hero.lvl??null}:{})};
  if(kind==='tay-luyen')facts.refine=hero.tayLuyen??{tong:0,kv:0};
  if(kind==='cong-trang:cot-co')facts.cotCo=hero.cotCo??null;
  const bytes=await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(facts)));
  return encode(new Uint8Array(bytes));
}
export async function issueNpcOperation(row,kind,secret,hero={},scope){
  if(!KINDS.has(kind)||!validScope(scope))fail();
  const state=receiptState(hero,row.id);
  const payload={v:1,cid:row.id,seq:state.rev,fingerprint:await fingerprint(hero,kind),kind,id:crypto.randomUUID(),...(scope===undefined?{}:{scope})};
  const encoded=encode(encoder.encode(JSON.stringify(payload)));
  const signature=await crypto.subtle.sign('HMAC',await key(secret),encoder.encode('npc-operation:'+encoded));
  return {v:1,cid:row.id,token:encoded+'.'+encode(new Uint8Array(signature))};
}
function receiptState(hero,cid){
  const state=hero.srv?.npcOps;
  if(state===undefined)return {v:1,cid,rev:0,entries:[]};
  if(!state||state.v!==1||state.cid!==cid||!Number.isSafeInteger(state.rev)||state.rev<0||!Array.isArray(state.entries)||state.entries.length>LIMIT)fail();
  const ids=new Set();
  for(const entry of state.entries){
    if(!entry||!uuid(entry.id)||ids.has(entry.id)||!KINDS.has(entry.kind)||typeof entry.intent!=='string'||entry.intent.length>2048||!entry.response||typeof entry.response!=='object'||Array.isArray(entry.response))fail();
    ids.add(entry.id);
  }
  return state;
}
function canonicalIntent(body){
  const entries=Object.entries(body).filter(([name])=>name!=='npcToken').sort(([a],[b])=>a.localeCompare(b));
  for(const[name,value]of entries){
    if(value===null||['string','number','boolean'].includes(typeof value))continue;
    if(name==='khoa'&&Array.isArray(value)&&value.length<=6&&value.every(entry=>entry===null||['string','number','boolean'].includes(typeof entry)))continue;
    fail();
  }
  const intent=JSON.stringify(Object.fromEntries(entries));
  if(intent.length>2048)fail();
  return intent;
}
export async function checkNpcOperation(hero,row,kind,body,secret,scope){
  if(!KINDS.has(kind)||!validScope(scope))fail();
  if(body.cid!==row.id||typeof body.npcToken!=='string'||body.npcToken.length>2048)fail();
  const parts=body.npcToken.split('.');if(parts.length!==2)fail();
  if(!await crypto.subtle.verify('HMAC',await key(secret),decode(parts[1]),encoder.encode('npc-operation:'+parts[0])))fail();
  let payload;try{payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decode(parts[0])));}catch{fail();}
  if(payload?.v!==1||payload.cid!==row.id||payload.kind!==kind||!uuid(payload.id)||!Number.isSafeInteger(payload.seq)||payload.seq<0||typeof payload.fingerprint!=='string')fail();
  const state=receiptState(hero,row.id),intent=canonicalIntent(body),receipt=state.entries.find(entry=>entry.id===payload.id);
  if(receipt){
    if(receipt.kind!==kind||receipt.intent!==intent)fail();
    const response=structuredClone(receipt.response);delete response.di;delete response.satThu;
    return {replay:true,response:{...response,nv:structuredClone(hero),npcAck:{v:1,cid:row.id,id:payload.id,replayed:true}}};
  }
  if(payload.scope!==scope||payload.seq!==state.rev||payload.fingerprint!==await fingerprint(hero,kind))fail();
  return {replay:false,id:payload.id,kind,intent};
}
export function commitNpcOperation(hero,row,operation,response){
  if(!KINDS.has(operation?.kind))fail();
  const state=receiptState(hero,row.id),summary=structuredClone(response);delete summary.nv;delete summary.npcAck;
  if(state.entries.some(entry=>entry.id===operation.id))fail();
  const entries=[...state.entries,{id:operation.id,kind:operation.kind,intent:operation.intent,response:summary}].slice(-LIMIT);
  if(hero.srv===undefined)hero.srv={};
  if(!hero.srv||typeof hero.srv!=='object'||Array.isArray(hero.srv))fail();
  if(!Number.isSafeInteger(state.rev+1))fail();
  hero.srv.npcOps={v:1,cid:row.id,rev:state.rev+1,entries};
  return {...response,npcAck:{v:1,cid:row.id,id:operation.id,replayed:false}};
}
