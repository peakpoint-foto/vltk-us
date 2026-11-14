import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {nativeDirectAwardFlow} from '../src/pve-native-direct-award.js';
const table=JSON.parse(readFileSync(new URL('../src/data/native-level-up.json',import.meta.url),'utf8'));
const result=JSON.parse(readFileSync(0,'utf8')).map(([input,delta])=>{
 input.experience=BigInt(input.experience);input.nextLevelExp=BigInt(input.nextLevelExp);
 const before=structuredClone(input),flow=nativeDirectAwardFlow(input,BigInt(delta),table),events=[];let reply;
 for(;;){const next=flow.next(reply);if(next.done){assert.deepEqual(input,before);return{...next.value,events};}
  const {state,operationId,...event}=next.value;events.push(event);reply={operationId,handled:true};
 }
});
process.stdout.write(JSON.stringify(result,(_,value)=>typeof value==='bigint'?value.toString():value));
