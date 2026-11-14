// Test-only batch bridge. Production math is compared against the Python oracle.
import {readFileSync} from 'node:fs';
import TABLE from '../src/native-partner-exp.json';
import {nativeX87Float32Add,nativeX87Float32Product,nativeX87Float32Ratio} from '../src/pve-native-exp.js';
import {nativePartnerExpFlow} from '../src/pve-native-partner-exp.js';
const view=new DataView(new ArrayBuffer(4));
const decode=bits=>{view.setUint32(0,bits);return view.getFloat32(0);};
const encode=value=>{view.setFloat32(0,value);return view.getUint32(0);};
const normalize=state=>{const result=structuredClone(state);for(const group of ['attrs','growth'])for(const key of Object.keys(result[group]))result[group][key]=encode(result[group][key]);for(const key of ['lifeRestore','restoreRate'])result[key]=encode(result[key]);return result;};
const request=JSON.parse(readFileSync(0,'utf8'));
const math=request.math.map(([op,a,b,cw])=>{const result=op==='add'?nativeX87Float32Add(decode(a),decode(b),cw):op==='product'?nativeX87Float32Product(a,decode(b),cw):nativeX87Float32Ratio(a,decode(b),cw);return [encode(result.stored),result.integer];});
const flows=request.flows.map(({state,experience,stacking,findIndex})=>{
 const original=structuredClone(state),flow=nativePartnerExpFlow(state,experience,stacking,TABLE),events=[];let reply;
 for(;;){const step=flow.next(reply);if(step.done){if(JSON.stringify(state)!==JSON.stringify(original))throw Error('Caller mutated');return{state:normalize(step.value.state),levelCalls:step.value.levelCalls,events};}
  const {state:draft,...event}=step.value;events.push(event);reply=event.kind==='findPartner'?findIndex:undefined;
 }
});
process.stdout.write(JSON.stringify({math,flows}));
