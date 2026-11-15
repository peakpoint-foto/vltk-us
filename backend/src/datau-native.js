// server1 tl_checktask: source-row identity is significant (TaskID is not unique).
import NATIVE from './datau-native.json';
export {NATIVE};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const counter=(hero,key)=>hero.taskPc?.[key]??0;
export function datauBand(level){
 let band=NATIVE.bac[0];for(const b of NATIVE.bac)if(level>=b[0])band=b;return band;
}
export function datauTemplate(type,id,row){
 return NATIVE.nv[type]?.find(q=>q.id===id&&(row===undefined||q.row===row));
}
export function datauAllowed(type,q,link){
 return !!q&&integer(link)&&link>=1&&link<=20&&q.r[link-1]>0&&
  !(type===5&&NATIVE.filters.CFG_DaTau_BoNhiemVuPK===1&&q.req.NumericType===5);
}
export function datauSelect(level,random=Math.random){
 const band=datauBand(level),link=band[1]+Math.floor(random()*(band[2]-band[1]+1));
 const pools=Object.entries(NATIVE.nv).map(([t,rows])=>[Number(t),rows.filter(q=>datauAllowed(Number(t),q,link))]).filter(([,rows])=>rows.length);
 const [type,rows]=pools[Math.min(pools.length-1,Math.floor(random()*pools.length))];
 let value=random()*rows.reduce((n,q)=>n+q.r[link-1],0),q=rows[rows.length-1];
 for(const entry of rows){value-=entry.r[link-1];if(value<=0){q=entry;break;}}
 return {type,q,link};
}
function stat(hero,type){
 if(type===2)return {lvl:hero.lvl,exp:hero.exp??0};
 if(type===3)return hero.repute??0;
 if(type===4)return counter(hero,151);
 if(type===6)return counter(hero,747);
 return null; // New PK tasks are excluded by the pinned server1 configuration.
}
export function datauContract(hero,cid,type,q,nonce=crypto.randomUUID()){
 const baseline=type===5?stat(hero,q.req.NumericType):null;
 if(type===5&&(q.req.NumericType===2?(!integer(baseline?.lvl)||baseline.lvl<1||!integer(baseline.exp)):!integer(baseline)))return null;
 const contract={v:1,source:NATIVE.source,cid,type,id:q.id,row:q.row,nonce,baseline};
 hero.srv??={};hero.srv.daTau={v:1,source:contract.source,cid,type,row:q.row,nonce};
 hero.taskPc??={};hero.taskPc[1021]=type;hero.taskPc[1030]=q.row;
 if(type===4){hero.taskPc[1025]=0;hero.taskPc[1031]=q.req.MapID;hero.taskPc[1032]=q.req.MapType+q.req.Num*256;}
 return contract;
}
export function datauBound(hero,cid,task){
 let contract;try{contract=JSON.parse(task.contract);}catch{return null;}
 if(!contract||contract.v!==1||contract.source!==NATIVE.source||contract.cid!==cid||contract.type!==task.loai||contract.id!==task.id_nv||!integer(contract.row)||typeof contract.nonce!=='string'||!/^[0-9a-f-]{36}$/.test(contract.nonce))return null;
 const q=datauTemplate(contract.type,contract.id,contract.row),context=hero.srv?.daTau;
 if(!q||!context||context.v!==1||context.source!==contract.source||context.cid!==cid||context.type!==contract.type||context.row!==contract.row||context.nonce!==contract.nonce||hero.taskPc?.[1021]!==contract.type||hero.taskPc?.[1030]!==contract.row)return null;
 if(contract.type===4&&(hero.taskPc[1031]!==q.req.MapID||hero.taskPc[1032]!==q.req.MapType+q.req.Num*256))return null;
 return {contract,q};
}
export const datauScope=task=>{
 let contract;try{contract=JSON.parse(task.contract);}catch{}
 return contract?.nonce?'dt:'+task.id+':'+contract.nonce:'dt:legacy:'+task.id;
};
function magic(item){
 const native=item.pcNative?.version===4?item.pcNative:item.pcReward?.version===4?item.pcReward:null;
 return Array.isArray(native?.magic)?native.magic.slice(0,6).filter(m=>Array.isArray(m)&&Number.isSafeInteger(m[0])&&Number.isSafeInteger(m[1])):[];
}
export function datauItemMatches(type,req,item){
 if(!item||item.n!==1)return false;
 const base=NATIVE.items[item.k];
 if(!base||!Number.isInteger(item.s)||item.s<0||item.s>4)return false;
 const [genre,detail,particular,level]=base;
 const sameBase=genre===req.Genre&&detail===req.Detail&&particular===req.Particular;
 const magicMatch=()=>magic(item).some(m=>m[0]===req.MagicEnName&&m[1]>=req.MinValue&&m[1]<=req.MaxValue);
 if(type===1)return sameBase&&level===req.Level&&item.s===req.GoodsFive;
 if(type===2){
  if(!sameBase)return false;
  // In native's magic branch, level and series intentionally do not participate.
  if(req.MagicEnName!=='n')return magicMatch();
  return (req.Level==='n'||req.Level===level)&&(req.GoodsFive==='n'||req.GoodsFive===item.s);
 }
 return type===3&&magicMatch();
}
export function datauExpGain(baseline,hero){
 if(!integer(baseline?.lvl)||baseline.lvl<1||!integer(baseline.exp)||!integer(hero.lvl)||hero.lvl<1||!integer(hero.exp))return null;
 if(baseline.lvl>=hero.lvl)return hero.exp-baseline.exp;
 let total=hero.exp-baseline.exp;
 for(let level=baseline.lvl;level<hero.lvl;level++){
  const need=NATIVE.levelExp[level];if(!integer(need))return null;total+=need;if(!Number.isSafeInteger(total))return null;
 }
 return total;
}
// Checks and consumes only a cloned server character; the caller commits all effects atomically.
export function datauComplete(hero,bound,uid){
 const {contract,q}=bound,type=contract.type,req=q.req;
 if(type<=3){
  if(!Number.isSafeInteger(uid)||uid<=0||!Array.isArray(hero.bag))return false;
  const matches=hero.bag.filter(item=>item.u===uid);
  if(matches.length!==1||!datauItemMatches(type,req,matches[0]))return false;
  if(type<=2)hero.bag=hero.bag.filter(item=>item.u!==uid);
  return true;
 }
 if(type===4){const n=counter(hero,1025);if(!integer(n)||n<req.Num)return false;hero.taskPc[1025]=0;return true;}
 if(type===5){
  const now=stat(hero,req.NumericType),gain=req.NumericType===2?datauExpGain(contract.baseline,hero):integer(now)&&integer(contract.baseline)?now-contract.baseline:null;
  return Number.isSafeInteger(gain)&&gain>=req.NumericValue;
 }
 if(type===6){const n=counter(hero,1027);if(!integer(n)||n<req.Num)return false;hero.taskPc[1027]=n-req.Num;return true;}
 return false;
}
export function datauRelease(hero){delete hero.srv.daTau;hero.taskPc[1021]=0;}
