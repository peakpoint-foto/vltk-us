const MAPS=['qcCho','snCho','mcvCho'];
const grants=ph=>MAPS.flatMap(key=>[...(ph[key]?.values()||[])].flatMap(entry=>entry._grants||[]));
export function producerOf(ph){
 if(!ph.state?.id)return null;
 const id=ph.state.id.toString();if(!/^[0-9a-f]{64}$/.test(id))throw Error('receipt-source');
 return 'combat:'+id;
}
export class ReceiptCheckpointConflict extends Error{
 constructor(producer,checkpoint){super('room-reward-checkpoint-ahead');this.producer=producer;this.checkpoint=checkpoint;}
}
export function committedReceiptSource(ph){
 const control=ph.qcStored?.get('qc:receiptState:source');
 return control?JSON.parse(control).value:null;
}
export function receiptPosition(grant){
 if(grant.producer===undefined&&grant.sequence===undefined)return null;
 if(!/^combat:[0-9a-f]{64}$/.test(grant.producer)||!Number.isSafeInteger(grant.sequence)||grant.sequence<=0)throw Error('room-reward-receipt-position');
 return {producer:grant.producer,sequence:grant.sequence};
}
export function validateReceiptState(ph){
 const state=ph.qcReceiptState,positions=grants(ph).map(receiptPosition);
 if(!state){if(positions.some(Boolean))throw Error('receipt-sequence-state');return;}
 if(state.producer!==producerOf(ph))throw Error('receipt-source');
 if(!Number.isSafeInteger(state.sequence)||state.sequence<0)throw Error('receipt-sequence');
 if(state.checkpoint!==undefined&&(!Number.isSafeInteger(state.checkpoint)||state.checkpoint<0||state.checkpoint>state.sequence))throw Error('receipt-checkpoint-state');
 if(state.blockedCheckpoint!==undefined&&(!Number.isSafeInteger(state.blockedCheckpoint)||state.blockedCheckpoint<=state.sequence))throw Error('receipt-checkpoint-state');
 const seen=new Set();
 for(const position of positions)if(position){
  if(position.producer!==state.producer||position.sequence>state.sequence||seen.has(position.sequence))throw Error('receipt-sequence');
  seen.add(position.sequence);
 }
}
export function prepareReceiptPositions(ph){
 validateReceiptState(ph);
 const producer=producerOf(ph);if(!producer)return;
 const state=ph.qcReceiptState||(ph.qcReceiptState={producer,sequence:0});
 const stored=ph.qcStored?.get('qc:receiptState:source');
 if(stored&&state.sequence<JSON.parse(stored).value.sequence)throw Error('receipt-sequence-regression');
 if(stored&&(state.checkpoint||0)<(JSON.parse(stored).value.checkpoint||0))throw Error('receipt-checkpoint-regression');
 for(const grant of grants(ph))if(!receiptPosition(grant)){
  if(state.sequence===Number.MAX_SAFE_INTEGER)throw Error('receipt-sequence-exhausted');
  grant.producer=producer;grant.sequence=++state.sequence;
 }
 validateReceiptState(ph);
}
function watermark(state,pending){
 if(!state)return null;
 let sequence=state.sequence;
 for(const grant of pending){const position=receiptPosition(grant);if(!position)return {producer:state.producer,sequence:0};sequence=Math.min(sequence,position.sequence-1);}
 return {producer:state.producer,sequence};
}
export function receiptCheckpointPending(ph){
 const target=watermark(ph.qcReceiptState,grants(ph));
 return !!target&&target.sequence>(ph.qcReceiptState.checkpoint||0);
}
// Use only rows whose storage transaction was acknowledged, never an in-flight
// heap cleanup. D1 retirement must follow the source's durable forgetting.
export function committedReceiptCheckpoint(ph){
 const control=ph.qcStored?.get('qc:receiptState:source');if(!control)return null;
 const state=JSON.parse(control).value,pending=[];
 if(state.sequence<=(state.checkpoint||0))return null;
 for(const encoded of ph.qcStored.values()){
  const row=JSON.parse(encoded);
  if(['reward','snReward','mcReward'].includes(row.type))pending.push(...(row.value.entry._grants||[]));
 }
 const target=watermark(state,pending);
 return target.sequence>(state.checkpoint||0)?target:null;
}
