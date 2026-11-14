import {drinkState,validDrinkStream,DRINK_STREAM_LIMIT} from './drink-stream.js';
import {savedMovementPosition} from './movement-anchor.js';
import {movementEpoch} from './movement-epoch.js';

const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
const failure=reason=>({ok:false,reason});
const validResult=value=>object(value)&&Number.isSafeInteger(value.z)&&value.z>0&&Array.isArray(value.at)&&value.at.length===2&&value.at.every(n=>Number.isFinite(n)&&n>=0);
function registered(hero,cid,stream){
  const state=drinkState(hero,cid);
  return state&&Object.keys(state.streams).length<=DRINK_STREAM_LIMIT&&Object.hasOwn(state.streams,stream)&&Number.isSafeInteger(state.streams[stream])&&state.streams[stream]>=0;
}
// The caller supplies a canonical fingerprint of its validated action fields.
// Validation is read-only. Resources, transfer and this receipt must be written
// by the caller's one character CAS, never by separate persistence calls.
export function beginMovementIntent(hero,cid,packet,fingerprint){
  if(!object(packet)||!Number.isSafeInteger(cid)||cid<=0||packet.cid!==cid||!validDrinkStream(packet.stream)
    ||!Number.isSafeInteger(packet.seq)||packet.seq<1||!Number.isSafeInteger(packet.from)||packet.from<=0
    ||!Number.isSafeInteger(packet.epoch)||packet.epoch<0||typeof fingerprint!=='string'||!fingerprint.length||fingerprint.length>2048)
    return failure('invalid-intent');
  if(!registered(hero,cid,packet.stream))return failure('retired-stream');
  const state=hero.srv?.travel;
  if(state!==undefined&&(!object(state)||state.cid!==cid||!object(state.streams)||Object.keys(state.streams).length>DRINK_STREAM_LIMIT))return failure('invalid-receipt');
  const hasEntry=!!state&&Object.hasOwn(state.streams,packet.stream),entry=hasEntry?state.streams[packet.stream]:null;
  if(hasEntry&&(!object(entry)||!Number.isSafeInteger(entry.seq)||entry.seq<1||typeof entry.fingerprint!=='string'||!validResult(entry.result)))return failure('invalid-receipt');
  const seq=entry?.seq??0;
  if(packet.seq===seq){
    if(entry.fingerprint!==fingerprint)return failure('conflicting-replay');
    return {ok:true,replay:true,result:structuredClone(entry.result),cid,stream:packet.stream,seq};
  }
  if(packet.seq!==seq+1)return failure('intent-sequence');
  const position=savedMovementPosition(hero),epoch=movementEpoch(hero);
  if(!position||position.z!==packet.from||epoch===null||epoch!==packet.epoch)return failure('stale-origin');
  return {ok:true,replay:false,cid,stream:packet.stream,seq:packet.seq,fingerprint};
}
export function commitMovementIntent(hero,ticket,result){
  if(!ticket?.ok||ticket.replay||!registered(hero,ticket.cid,ticket.stream)||!validResult(result))throw Error('movement-intent-commit');
  const previous=hero.srv?.travel,entries=previous?.cid===ticket.cid&&object(previous.streams)?previous.streams:{};
  if((entries[ticket.stream]?.seq??0)+1!==ticket.seq)throw Error('movement-intent-sequence');
  const streams=Object.create(null);
  for(const id of Object.keys(drinkState(hero,ticket.cid).streams))if(Object.hasOwn(entries,id))streams[id]=entries[id];
  streams[ticket.stream]={seq:ticket.seq,fingerprint:ticket.fingerprint,result:structuredClone(result)};
  hero.srv.travel={cid:ticket.cid,streams};
}
