import HEAL from './thuoc-heal.json';
import SOURCE from './cua-hang-nguon.json';
const extraEffects = Object.fromEntries(SOURCE.shops[99].items.map(item => [item.k,
  Object.fromEntries(item.attrs.filter(([id]) => id === 153 || id === 154 || id === 109)
    .map(([id,v,t]) => [{153:'hp',154:'mp',109:'giaiDoc'}[id], [v,id === 109 ? t : t/10]]))
]));
import {tinhChiso} from './chiso.js';
import {drinkState,validDrinkStream} from './drink-stream.js';
import {privateManaEnabled,settlePrivateMana,privateManaSnapshot} from './private-mana.js';
import {startManaPotion} from './private-mana-potion.js';

// Both pulse and sort must debit pending drinks before changing stack UIDs.
// Unmanaged resources and HP retain their existing policy. Managed MP follows
// the exported potion value/count with a durable half-second tail.
function consumeKnownDrinks(hero,entries,stats,cid){
  const health=hero.srv?.mau;
  let count=0,healed=false;
  if(!Array.isArray(entries)||!entries.length)return {count,health:null};
  if(!health||hero.srv.chet||!Number.isFinite(Number(health.hp))||Number(health.hp)<=0||!Number.isFinite(Number(health.mp)))return {count,health:null};
  stats=stats||tinhChiso(hero);
  const hpMax=Math.max(1,Number(stats.hpMax)||1),mpMax=Math.max(1,Number(stats.mpMax)||1);
  for(const entry of (Array.isArray(entries)?entries:[]).slice(0,30)){
    const uid=Number(Array.isArray(entry)?entry[0]:entry),requested=Number(Array.isArray(entry)?entry[1]??1:1);
    if(!Number.isSafeInteger(uid)||uid<1||!Number.isSafeInteger(requested)||requested<1||requested>99)continue;
    const item=(hero.bag||[]).find(b=>b&&Number(b.u)===uid),available=Number(item?.n);
    if(!Number.isSafeInteger(available)||available<1)continue;
    const effect=Object.hasOwn(HEAL.heal,item.k)?HEAL.heal[item.k]:(extraEffects[item.k] || null);
    // Poison is simulated by World; authorize its medicine debit without HP/MP healing.
    // Stamina remains unsupported and retains its items.
    if(!effect||(!effect.hp&&!effect.mp&&!effect.giaiDoc))continue;
    const used=Math.min(requested,available);
    item.n=available-used;count+=used;
    if(item.n===0)hero.bag.splice(hero.bag.indexOf(item),1);
    if(effect.hp||effect.mp)healed=true;
    if(effect.hp)health.hp=Math.min(hpMax,Math.round(Number(health.hp))+(Number(effect.hp[0])||0)*(Number(effect.hp[1])||1)*used);
    if(effect.mp){
      if(privateManaEnabled(hero))startManaPotion(hero,cid,effect.mp,mpMax,used);
      else health.mp=Math.min(mpMax,Math.round(Number(health.mp))+(Number(effect.mp[0])||0)*(Number(effect.mp[1])||1)*used);
    }
  }
  if(!count)return {count,health:null};
  return {count,health:healed?{hp:Math.round(health.hp),hpMax,mp:Math.round(health.mp),mpMax}:null};
}

// [localUID, quantity, serverNonce, sequence, characterCID]. The cursor lives
// beside inventory under the same character CAS; retired nonces stay retired.
export function consumeDrinks(hero,entries,stats,cid){
  let count=0,health=null;
  const rows=Array.isArray(entries)?entries:[];
  if(rows.length>256)return {error:'Quá nhiều lượt uống chờ đồng bộ',code:'thuoc-thu-tu'};
  for(const row of rows){
    if(!Array.isArray(row)||row.length!==5||!validDrinkStream(row[2])||!Number.isSafeInteger(row[3])||row[3]<1||row[4]!==cid)
      return {error:'Dữ liệu uống thuốc đã cũ — hãy tải lại trò chơi',code:'thuoc-phien'};
  }
  const mana=privateManaEnabled(hero)?settlePrivateMana(hero,cid):null;
  if(mana)stats={...(stats||tinhChiso(hero)),hpMax:mana.hpMax,mpMax:mana.mpMax};
  const state=drinkState(hero,cid);
  for(const [uid,n,stream,seq] of rows){
    if(!state||!Object.hasOwn(state.streams,stream))continue;
    const ack=state.streams[stream];
    if(!Number.isSafeInteger(ack)||ack<0)continue;
    if(seq<=ack)continue;
    if(seq!==ack+1)return {error:'Lượt uống thuốc chưa đồng bộ đủ — hãy tải lại trò chơi',code:'thuoc-thu-tu'};
    state.streams[stream]=seq;
    const result=consumeKnownDrinks(hero,[[uid,n]],stats,cid);
    count+=result.count;health=result.health||health;
  }
  return {count,health,...(mana?{mana:privateManaSnapshot(hero,cid)}:{})};
}
