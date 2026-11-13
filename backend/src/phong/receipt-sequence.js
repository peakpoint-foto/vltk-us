const MAPS=['qcCho','snCho','mcvCho'];
const grants=ph=>MAPS.flatMap(key=>[...(ph[key]?.values()||[])].flatMap(entry=>entry._grants||[]));
function producerOf(ph){
 if(!ph.state?.id)return null;
 const id=ph.state.id.toString();if(!/^[0-9a-f]{64}$/.test(id))throw Error('receipt-source');
 return 'combat:'+id;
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
 for(const grant of grants(ph))if(!receiptPosition(grant)){
  if(state.sequence===Number.MAX_SAFE_INTEGER)throw Error('receipt-sequence-exhausted');
  grant.producer=producer;grant.sequence=++state.sequence;
 }
 validateReceiptState(ph);
}
