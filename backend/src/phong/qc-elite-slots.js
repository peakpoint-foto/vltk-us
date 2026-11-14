import {GH} from '../gioihan.js';
// A nonboss spawn slot keeps its elite ticket through client removal/replacement.
// Only an authoritative death releases it for a new draw.
export function initEliteSlots(q){
 const cap=GH.qc.cap||8,actors=[...q.mobs.values()].filter(m=>!m.boss);
 if(q.eliteSlots===undefined){
  if(actors.length>cap)throw Error('qc-elite-legacy-capacity');
  q.eliteSlots=Array(cap).fill(null);
  actors.forEach((m,i)=>{m.eliteSlot=i;m.ta=m.ta?1:0;q.eliteSlots[i]=m.ta;});
 }
 if(!Array.isArray(q.eliteSlots)||q.eliteSlots.length!==cap||Array.from(q.eliteSlots).some(t=>t!==null&&t!==0&&t!==1))throw Error('qc-elite-slots-invalid');
 const used=new Set();
 for(const m of actors){const slot=m.eliteSlot;if((m.ta!==0&&m.ta!==1)||!Number.isInteger(slot)||slot<0||slot>=cap||used.has(slot)||q.eliteSlots[slot]!==Number(!!m.ta))throw Error('qc-elite-slot-owner-invalid');used.add(slot);}
 return used;
}
export function freeEliteSlot(q){const used=initEliteSlots(q);return q.eliteSlots.findIndex((_,slot)=>!used.has(slot));}
export function releaseEliteSlot(q,mob){if(!mob.boss){initEliteSlots(q);q.eliteSlots[mob.eliteSlot]=null;}}
